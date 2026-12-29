// Конвейер новостей: источники → кандидаты → голоса → пересказ и проверка → турнир картинок.
// Работает на сервере (Workflows): вкладку можно закрыть. Каждая новость идёт отдельным запуском
import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from 'cloudflare:workers'
import { NonRetryableError } from 'cloudflare:workflows'
import criteriaFile from '../news-criteria.txt?raw'
import sourcesFile from '../news-sources.txt?raw'
import type { Branch, Candidate, ImageVote, NewsItem, NewsRun, NewsVote, Variant } from '../src/news-types.ts'
import { ask, line, needsLicense, outOfQuota, picture } from './ai.ts'
import { articleText, download, parseFeed, sameStory, type Item } from './feeds.ts'
import { EDITOR, JUDGES, SPARE_JUDGE } from './tournament.ts'

export type NewsEnv = { AI: Ai; PHOTOS: KVNamespace; NEWS_RUN: Workflow; NEWS_STORY: Workflow }
type StoryParams = { run: string; queue: Candidate[]; index: number; votes: NewsVote[]; candidates: Candidate[]; sources: NewsItem['sources'] }

const TEXT_JUDGES = [JUDGES[0], JUDGES[1], '@cf/mistralai/mistral-small-3.1-24b-instruct']
const CHECKER = JUDGES[1]
const PAINTER = '@cf/black-forest-labs/flux-2-klein-4b'
const STORIES = 3
const PER_SOURCE = 6
const FRESH_DAYS = 7
const MIN_VARIANTS = 2
const MAX_VARIANTS = 4
// добавляется к каждому промпту картинки кодом, модель это отменить не может
const IMAGE_RULES = 'Editorial illustration. No real people, no human faces, no logos, no brand names, no text, no letters.'

const lines = (file: string) => file.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
const criteria = lines(criteriaFile).join('\n')
export const sources = lines(sourcesFile).map((l) => {
  const [name, url] = l.split('|').map((part) => part.trim())
  return { name, url }
}).filter((s) => s.name && s.url)

const get = async <T>(env: NewsEnv, key: string, fallback: T) => (await env.PHOTOS.get<T>(key, 'json')) ?? fallback
const put = (env: NewsEnv, key: string, value: unknown) => env.PHOTOS.put(key, JSON.stringify(value))

export const newsList = (env: NewsEnv) => get<NewsItem['summary'][]>(env, 'news:index', [])
export const newsItem = (env: NewsEnv, id: string) => env.PHOTOS.get<NewsItem>(`news:item:${id}`, 'json')
export const lastRun = (env: NewsEnv) => env.PHOTOS.get<NewsRun>('news:run', 'json')

// Запуск по расписанию или по кнопке. Два запуска сразу не идут
export async function startNews(env: NewsEnv, by: NewsRun['by']) {
  const current = await lastRun(env)
  if (current?.status === 'running' && Date.now() - current.started < 30 * 60_000) return null
  const run: NewsRun = { id: crypto.randomUUID(), by, started: Date.now(), status: 'running', step: 'Собираю новости', found: 0, chosen: [], votes: [] }
  await put(env, 'news:run', run)
  await env.NEWS_RUN.create({ id: run.id, params: { run: run.id } })
  return run
}

async function progress(env: NewsEnv, id: string, change: Partial<NewsRun>) {
  const run = await lastRun(env)
  if (run?.id === id) await put(env, 'news:run', { ...run, ...change })
}

const retry = { retries: { limit: 2, delay: '10 seconds' as const }, timeout: '5 minutes' as const }

// шаг с повторами; когда лимит кончился, повторять бессмысленно
function steps(step: WorkflowStep) {
  return <T>(name: string, work: () => Promise<T>): Promise<T> =>
    step.do(name, retry, async () => {
      try {
        return (await work()) as never
      } catch (error) {
        if (outOfQuota(error)) throw new NonRetryableError('Дневной лимит Workers AI закончился.')
        throw error
      }
    }) as Promise<T>
}

export class NewsRunWorkflow extends WorkflowEntrypoint<NewsEnv, { run: string }> {
  async run(event: WorkflowEvent<{ run: string }>, step: WorkflowStep) {
    const env = this.env
    const id = event.payload.run
    const run = steps(step)
    try {
      const feeds: { name: string; found: number; error?: string; items: Item[] }[] = []
      for (const source of sources) {
        // недоступный сайт не должен останавливать весь запуск
        feeds.push(await run(`feed ${source.name}`, async () => {
          try {
            const since = Date.now() - FRESH_DAYS * 86_400_000
            const items = parseFeed(await download(source.url)).filter((item) => item.date >= since)
            return { name: source.name, found: items.length, items: items.slice(0, PER_SOURCE * 2) }
          } catch (error) {
            return { name: source.name, found: 0, error: String(error).slice(0, 100), items: [] }
          }
        }))
      }

      const candidates = await run('candidates', async () => {
        // то, что уже выбирали, второй раз не берём
        const seen = await get<{ link: string; title: string }[]>(env, 'news:seen', [])
        const list: Candidate[] = []
        // берём по очереди из каждого источника, чтобы порядок не выдавал издание
        for (let i = 0; i < PER_SOURCE * 2; i++) {
          for (const feed of feeds) {
            const item = feed.items[i]
            if (!item || list.filter((c) => c.source === feed.name).length >= PER_SOURCE) continue
            if ([...seen, ...list].some((old) => old.link === item.link || sameStory(old.title, item.title))) continue
            list.push({ n: list.length + 1, title: item.title, summary: item.summary, link: item.link, source: feed.name })
          }
        }
        await progress(env, id, { found: list.length, step: 'Три модели выбирают новости' })
        return list
      })
      if (!candidates.length) throw new NonRetryableError('Свежих новостей не нашлось.')

      const votes: NewsVote[] = []
      // судьи видят только заголовок и начало текста, без источника и ссылки
      // издания иногда называют себя прямо в тексте — вычёркиваем и названия, и ссылки
      const names = new RegExp(sources.map((s) => s.name.split('(')[0].trim()).join('|'), 'gi')
      const sheet = candidates.map((c) => `${c.n}. ` + `${c.title}. ${c.summary}`.replace(/https?:\/\/\S+/g, '').replace(names, 'издание').slice(0, 300)).join('\n')
      for (const model of TEXT_JUDGES) {
        const name = model.split('/').pop()!
        votes.push(await run(`vote ${name}`, async () => {
          try {
            const { data } = await ask(env.AI, model, `Выбери ${STORIES} разные новости, самые интересные нашему покупателю.\nКритерии:\n${criteria}\n\nНовости:\n${sheet}\n\nВерни только JSON вида {"picks":[{"n":номер,"reason":"одна фраза по-русски"}]}.`, 600)
            const picks = (Array.isArray(data.picks) ? data.picks : [])
              .map((pick) => Object(pick) as Record<string, unknown>)
              .map((pick) => ({ n: Number(pick.n), reason: line(pick.reason, 300) }))
              .filter((pick, i, all) => candidates.some((c) => c.n === pick.n) && all.findIndex((p) => p.n === pick.n) === i)
              .slice(0, STORIES)
            return { model: name, picks, error: picks.length ? undefined : 'ответ непонятен' }
          } catch (error) {
            if (outOfQuota(error)) throw error
            return { model: name, picks: [], error: needsLicense(error) ? 'нужна лицензия' : 'модель не ответила' }
          }
        }))
      }

      await run('choose', async () => {
        // больше голосов — выше; при равенстве выше та, что стояла выше в списках судей
        const score = new Map<number, number>()
        for (const vote of votes) vote.picks.forEach((pick, place) => score.set(pick.n, (score.get(pick.n) ?? 0) + 100 - place))
        const queue = [...score].sort((a, b) => b[1] - a[1]).slice(0, STORIES).map(([n]) => candidates.find((c) => c.n === n)!)
        if (!queue.length) throw new NonRetryableError('Ни один голос не засчитан.')
        const seen = await get<{ link: string; title: string }[]>(env, 'news:seen', [])
        await put(env, 'news:seen', [...seen, ...queue.map(({ link, title }) => ({ link, title }))].slice(-500))
        await progress(env, id, { chosen: queue.map((c) => c.title), votes, step: `Новость 1 из ${queue.length}` })
        const params: StoryParams = { run: id, queue, index: 0, votes, candidates, sources: feeds.map(({ name, found, error }) => ({ name, found, error })) }
        await env.NEWS_STORY.create({ id: `${id}-0`, params })
        return true
      })
    } catch (error) {
      await run('failed', () => progress(env, id, { status: 'failed', step: error instanceof Error ? error.message : 'Ошибка' }))
    }
  }
}

const toBase64 = (bytes: Uint8Array) => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

async function dataUri(env: NewsEnv, id: string) {
  const bytes = new Uint8Array((await env.PHOTOS.get(`photo:${id}`, 'arrayBuffer'))!)
  return `data:${bytes[0] === 0x89 ? 'image/png' : 'image/jpeg'};base64,${toBase64(bytes)}`
}

// картинка только по тексту, без исходного фото
async function paint(env: NewsEnv, prompt: string) {
  const form = new FormData()
  form.append('prompt', prompt)
  form.append('width', '768')
  form.append('height', '768')
  const packed = new Response(form)
  const reply = (await env.AI.run(PAINTER as never, { multipart: { body: packed.body, contentType: packed.headers.get('content-type') } } as never)) as { image?: string }
  if (!reply.image) throw new Error('paint')
  const id = crypto.randomUUID()
  await env.PHOTOS.put(`photo:${id}`, Uint8Array.from(atob(reply.image), (c) => c.charCodeAt(0)) as BufferSource)
  return id
}

export class NewsStoryWorkflow extends WorkflowEntrypoint<NewsEnv, StoryParams> {
  async run(event: WorkflowEvent<StoryParams>, step: WorkflowStep) {
    const env = this.env
    const params = event.payload
    const { run: runId, queue, index } = params
    const story = queue[index]
    const run = steps(step)
    try {
      await this.story(run, story, params)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Ошибка'
      if (message.includes('лимит')) {
        await run('failed', () => progress(env, runId, { status: 'failed', step: message }))
        return
      }
      console.error('story', story.link, message)
    }
    // следующая новость — отдельным запуском, чтобы у каждой был свой лимит обращений
    await run('next', async () => {
      if (index + 1 < queue.length) {
        await progress(env, runId, { step: `Новость ${index + 2} из ${queue.length}` })
        await env.NEWS_STORY.create({ id: `${runId}-${index + 1}`, params: { ...params, index: index + 1 } })
      } else {
        await progress(env, runId, { status: 'done', step: 'Готово' })
      }
      return true
    })
  }

  async story(run: ReturnType<typeof steps>, story: Candidate, params: StoryParams) {
    const env = this.env
    const source = await run('source text', async () => {
      try {
        const text = articleText(await download(story.link))
        return text.length > story.summary.length ? text : story.summary
      } catch {
        return story.summary
      }
    })
    if (source.length < 200) throw new NonRetryableError('В источнике слишком мало текста.')

    // пересказ и проверка: не прошло — вторая попытка без лишнего, не прошло снова — не публикуем
    const checks: NewsItem['checks'] = []
    let retelling = { title: '', text: '' }
    for (let attempt = 1; attempt <= 2; attempt++) {
      retelling = await run(`retell ${attempt}`, async () => {
        const fix = checks.length ? `\nВ прошлый раз ты добавил то, чего нет в источнике, убери это: ${checks.at(-1)!.extra.join('; ')}` : ''
        const { data } = await ask(env.AI, EDITOR, `Перескажи новость своими словами по-русски: заголовок и 3–5 предложений. Только факты из текста, ничего не добавляй и не оценивай.${fix}\n\nТекст источника:\n${story.title}\n${source}\n\nВерни только JSON вида {"title":"...","text":"..."}.`, 900)
        const result = { title: line(data.title, 200), text: line(data.text, 1500) }
        if (!result.title || !result.text) throw new Error('retell')
        return result
      })
      const check = await run(`check ${attempt}`, async () => {
        const { data } = await ask(env.AI, CHECKER, `Сравни пересказ с источником. Перечисли всё, что есть в пересказе, но чего нет в источнике: факты, числа, имена, выводы.\n\nИсточник:\n${story.title}\n${source}\n\nПересказ:\n${retelling.title}\n${retelling.text}\n\nВерни только JSON вида {"extra":["..."]}. Если лишнего нет, {"extra":[]}.`, 500)
        if (!Array.isArray(data.extra)) throw new Error('check')
        return { extra: data.extra.map((x) => line(x, 300)).filter(Boolean).slice(0, 10) }
      })
      checks.push({ ...retelling, extra: check.extra })
      if (!check.extra.length) break
    }
    const passed = !checks.at(-1)!.extra.length

    const branches: Branch[] = []
    const imageVotes: ImageVote[] = []
    let winner = ''
    if (passed) {
      const prompts = await run('prompts', async () => {
        const { data } = await ask(env.AI, EDITOR, `Новость: ${retelling.title}. ${retelling.text}\n\nПридумай две разные картинки к ней без людей, лиц, логотипов и надписей. Опиши каждую по-английски одним промптом для генератора изображений: "a" — простая и буквальная, "b" — подробная, со светом, композицией и фоном. Верни только JSON вида {"a":"...","b":"..."}.`, 700)
        const result = { a: line(data.a, 500), b: line(data.b, 700) }
        if (!result.a || !result.b) throw new Error('prompts')
        return result
      })

      for (const [name, start] of [['А', prompts.a], ['Б', prompts.b]] as const) {
        const variants: Variant[] = []
        let prompt = `${start} ${IMAGE_RULES}`
        let added = ''
        for (let n = 1; n <= MAX_VARIANTS; n++) {
          const image = await run(`paint ${name}${n}`, () => paint(env, prompt))
          const critic = await run(`look ${name}${n}`, async () => {
            const { data } = await ask(env.AI, EDITOR, [
              { type: 'text', text: `Это иллюстрация к новости «${retelling.title}». Ответь: есть ли на ней лица людей, логотипы или надписи (forbidden), и можно ли ставить её к новости без замечаний (good). Если нельзя, напиши главный недостаток и одну строку по-английски, которую дописать в промпт. Верни только JSON вида {"forbidden":false,"good":false,"problem":"по-русски","en":"..."}.` },
              picture(await dataUri(env, image)),
            ], 400)
            return { forbidden: data.forbidden === true, good: data.good === true && data.forbidden !== true, problem: line(data.problem, 300), en: line(data.en, 300) }
          })
          variants.push({ image, prompt, added, problem: critic.good ? '' : critic.problem, forbidden: critic.forbidden })
          // от 2 до 4 вариантов: дальше только если модели не понравилось
          if (n >= MIN_VARIANTS && (critic.good || !critic.en)) break
          added = critic.en
          if (added) prompt = `${prompt}\n${added}`
        }
        branches.push({ name, variants })
      }

      // варианты с лицами, логотипами или надписями до голосования не доходят
      const all = branches.flatMap((b) => b.variants.map((v, i) => ({ ...v, label: `${b.name}${i + 1}` })))
      const allowed = all.filter((v) => !v.forbidden)
      for (const [judge, first] of JUDGES.entries()) {
        if (!allowed.length) break
        imageVotes.push(await run(`image vote ${judge}`, async () => {
          const content: unknown[] = [{ type: 'text', text: `Выбери лучшую иллюстрацию к новости «${retelling.title}». Картинок ${allowed.length}, перед каждой её номер.` }]
          for (const [i, variant] of allowed.entries()) content.push({ type: 'text', text: `Картинка ${i + 1}:` }, picture(await dataUri(env, variant.image)))
          content.push({ type: 'text', text: 'Верни только JSON вида {"winner":номер,"reason":"одна фраза по-русски"}.' })
          let model = first
          try {
            let reply
            try {
              reply = await ask(env.AI, model, content, 300)
            } catch (error) {
              if (!needsLicense(error)) throw error
              model = SPARE_JUDGE
              reply = await ask(env.AI, model, content, 300)
            }
            const choice = allowed[Number(reply.data.winner) - 1]
            return { model: model.split('/').pop()!, winner: choice?.label ?? '', reason: choice ? line(reply.data.reason, 300) : 'Ответ непонятен, голос не засчитан.' }
          } catch (error) {
            if (outOfQuota(error)) throw error
            return { model: model.split('/').pop()!, winner: '', reason: 'Модель не ответила.' }
          }
        }))
      }
      const count = (label: string) => imageVotes.filter((v) => v.winner === label).length
      // при ничьей остаётся более поздний вариант: он исправлен
      winner = [...allowed].sort((a, b) => count(b.label) - count(a.label) || b.label.slice(1).localeCompare(a.label.slice(1)))[0]?.label ?? ''
    }

    await run('publish', async () => {
      const id = event_id(params)
      const winnerImage = branches.flatMap((b) => b.variants.map((v, i) => ({ image: v.image, label: `${b.name}${i + 1}` }))).find((v) => v.label === winner)?.image ?? ''
      const summary = { id, title: retelling.title, text: retelling.text, image: winnerImage, date: Date.now(), source: story.source, link: story.link, published: passed }
      const item: NewsItem = { summary, sources: params.sources, candidates: params.candidates.map(({ n, title, source: from }) => ({ n, title, source: from })), votes: params.votes, chosen: story.n, checks, branches, imageVotes, winner }
      await put(env, `news:item:${id}`, item)
      // непроверенный пересказ не показываем в списке, но путь его остаётся в запуске
      if (passed) await put(env, 'news:index', [summary, ...(await newsList(env)).filter((n) => n.id !== id)].slice(0, 60))
      return true
    })
  }
}

const event_id = (params: StoryParams) => `${params.run}-${params.index}`
