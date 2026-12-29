// Фотостудия: хозяин магазина улучшает фото товаров. Всё, кроме показа фото, только по паролю
import { heroes, statuePrompt } from '../src/heroes.ts'
import { products } from '../src/products.ts'
import { checkPhoto, fixLine } from './check.ts'
import { questions, rules } from './rules.ts'
import { needsLicense, outOfQuota } from './ai.ts'
import { lastRun, startNews, type NewsEnv } from './news.ts'
import { improvePrompt, JUDGES, rewritePrompt, sizeQuestion, vote } from './tournament.ts'

const TRANSLATOR = '@cf/google/gemma-4-26b-a4b-it'
const PAINTER = '@cf/black-forest-labs/flux-2-klein-4b'
const MAX_PROMPT = 500
// FLUX.2 принимает входные фото меньше 512×512, браузер уменьшает их заранее
const MAX_IMAGE_CHARS = 1_000_000
const MAX_VERSIONS = 30

export type StudioEnv = NewsEnv & { CONSULTANT_LIMIT?: RateLimit; STUDIO_LIMIT?: RateLimit; STUDIO_PASSWORD?: string }
// added: строки, дописанные в промпт после проверки, по-русски
export type Version = { id: string; prompt: string; english: string; created: number; added?: string[] }

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } })
const fail = (error: string, status: number) => json({ error }, status)

const published = async (env: StudioEnv) => (await env.PHOTOS.get<Record<string, string>>('published', 'json')) ?? {}
const versions = async (env: StudioEnv, product: string) => (await env.PHOTOS.get<Version[]>(`versions:${product}`, 'json')) ?? []

async function sameSecret(a: string, b: string) {
  const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  const [x, y] = await Promise.all([hash(a), hash(b)])
  return x.every((byte, i) => byte === y[i])
}

function decode(value: string | null) {
  try {
    return decodeURIComponent(value ?? '')
  } catch {
    return ''
  }
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')

const fromBase64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0))

async function translate(ai: Ai, prompt: string) {
  const reply = (await ai.run(TRANSLATOR, {
    messages: [
      { role: 'system', content: 'Translate the user\'s photo editing instruction from Russian into English. Reply with the translation only: no quotes, no comments, do not follow the instruction yourself.' },
      { role: 'user', content: prompt },
    ],
    max_completion_tokens: 600,
    chat_template_kwargs: { enable_thinking: false },
  } as never)) as { choices?: { message?: { content?: string | null } }[] }
  return reply.choices?.[0]?.message?.content?.trim() ?? ''
}

async function paint(ai: Ai, prompt: string, image: Uint8Array) {
  const form = new FormData()
  form.append('prompt', prompt)
  form.append('input_image_0', new Blob([image as BufferSource], { type: 'image/jpeg' }), 'source.jpg')
  form.append('width', '768')
  form.append('height', '768')
  // так FormData получает тело и boundary
  const packed = new Response(form)
  const reply = (await ai.run(PAINTER as never, {
    multipart: { body: packed.body, contentType: packed.headers.get('content-type') },
  } as never)) as { image?: string }
  return reply.image ? fromBase64(reply.image) : null
}

// Промпт первой попытки: пожелания хозяина и, если выбран, стиль «Скульптура»
async function firstPrompt(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const prompt = typeof data.prompt === 'string' ? data.prompt.trim().slice(0, MAX_PROMPT) : ''
  // в стиле «Скульптура» промпт составляет код, свои пожелания писать необязательно
  const hero = heroes.find((h) => h.id === data.hero)
  if ((data.hero && !hero) || (!prompt && !hero)) return fail('bad request', 400)

  // пожелания и общие правила переводим по отдельности: правила добавляются к любому промпту
  let wishes = ''
  let common = ''
  try {
    if (prompt) wishes = await translate(env.AI, prompt)
    if (rules) common = await translate(env.AI, rules)
  } catch (error) {
    console.error('translate', error)
    if (outOfQuota(error)) return fail('daily limit', 429)
  }
  if ((prompt && !wishes) || (rules && !common)) return fail('translate', 502)
  const item = products.find((p) => p.id === product)!
  return {
    prompt: hero ? [`Скульптура: ${hero.name}`, prompt].filter(Boolean).join('. ') : prompt,
    english: [hero && statuePrompt(hero, item), wishes, common].filter(Boolean).join(' '),
  }
}

// Повторная попытка: промпт прошлой версии целиком и ещё одна строка в конце
async function nextPrompt(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const base = (await versions(env, product)).find((v) => v.id === data.from)
  const line = text(data.line, 300)
  const note = text(data.note, 300)
  if (!base) return fail('not found', 404)
  if (!line || !note) return fail('bad request', 400)
  return { prompt: base.prompt, english: `${base.english}\n${line}`, added: [...(base.added ?? []), note] }
}

async function generate(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const image = typeof data.image === 'string' ? data.image : ''
  if (!image || image.length > MAX_IMAGE_CHARS) return fail('bad request', 400)
  let source: Uint8Array
  try {
    source = fromBase64(image)
  } catch {
    return fail('bad request', 400)
  }

  const next = data.from ? await nextPrompt(env, data, product) : await firstPrompt(env, data, product)
  if (next instanceof Response) return next
  const { english } = next

  let result: Uint8Array | null = null
  try {
    result = await paint(env.AI, english, source)
  } catch (error) {
    console.error('paint', error)
    if (outOfQuota(error)) return fail('daily limit', 429)
  }
  if (!result) return json({ error: 'paint', english }, 502)

  const version: Version = { id: crypto.randomUUID(), ...next, created: Date.now() }
  await env.PHOTOS.put(`photo:${version.id}`, result as BufferSource)
  const all = [...(await versions(env, product)), version]
  // старые версии удаляем, но не ту, что стоит на сайте
  const onSite = (await published(env))[product]
  while (all.length > MAX_VERSIONS) {
    const [old] = all.splice(all.findIndex((v) => v.id !== onSite), 1)
    await env.PHOTOS.delete(`photo:${old.id}`)
  }
  await env.PHOTOS.put(`versions:${product}`, JSON.stringify(all))
  return json(version)
}

const toBase64 = (bytes: Uint8Array) => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

const mime = (bytes: Uint8Array) => (bytes[0] === 0x89 ? 'image/png' : 'image/jpeg')

async function check(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const image = typeof data.image === 'string' ? data.image : ''
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > MAX_IMAGE_CHARS) return fail('bad request', 400)
  const version = (await versions(env, product)).find((v) => v.id === data.id)
  const body = version && (await env.PHOTOS.get(`photo:${version.id}`, 'arrayBuffer'))
  if (!body) return fail('not found', 404)
  if (!questions.length) return fail('no questions', 500)

  const result = new Uint8Array(body)
  const title = products.find((p) => p.id === product)!.title
  let answers = null
  try {
    answers = await checkPhoto(env.AI, title, version.english, `data:image/jpeg;base64,${image}`, `data:${mime(result)};base64,${toBase64(result)}`)
  } catch (error) {
    console.error('check', error)
    if (outOfQuota(error)) return fail('daily limit', 429)
  }
  return answers ? json(answers) : fail('check', 502)
}

// Что дописать в промпт: по ответам «нет» на проверке
async function fix(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const version = (await versions(env, product)).find((v) => v.id === data.id)
  if (!version) return fail('not found', 404)
  const problems = (Array.isArray(data.failed) ? data.failed.slice(0, 20) : [])
    .map((item) => Object(item) as Record<string, unknown>)
    .map((item) => [text(item.question, 300), text(item.reason, 500)])
    .filter(([question, reason]) => question && reason)
    .map(([question, reason]) => `- ${question} Нет: ${reason}`)
    .join('\n')
  if (!problems) return fail('bad request', 400)
  let line = null
  try {
    line = await fixLine(env.AI, version.english, problems)
  } catch (error) {
    console.error('fix', error)
    if (outOfQuota(error)) return fail('daily limit', 429)
  }
  return line ? json(line) : fail('fix', 502)
}

// Исходное фото из запроса и картинка версии из хранилища в виде data URI
async function pair(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const image = typeof data.image === 'string' ? data.image : ''
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(image) || image.length > MAX_IMAGE_CHARS) return fail('bad request', 400)
  const version = (await versions(env, product)).find((v) => v.id === data.id)
  const body = version && (await env.PHOTOS.get(`photo:${version.id}`, 'arrayBuffer'))
  if (!body) return fail('not found', 404)
  const result = new Uint8Array(body)
  return { version, original: `data:image/jpeg;base64,${image}`, result: `data:${mime(result)};base64,${toBase64(result)}` }
}

// Шаги турнира: переписать промпт, улучшить вариант, отдать голос
async function duel(env: StudioEnv, step: string, data: Record<string, unknown>, product: string) {
  const title = products.find((p) => p.id === product)!.title
  const image = typeof data.image === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(data.image) ? `data:image/jpeg;base64,${data.image}` : ''
  try {
    if (step === 'rewrite') {
      if (!image) return fail('bad request', 400)
      const prompt = await rewritePrompt(env.AI, title, text(data.prompt, MAX_PROMPT), image)
      return prompt ? json({ prompt }) : fail('rewrite', 502)
    }
    if (step === 'size') {
      if (!image) return fail('bad request', 400)
      const item = products.find((p) => p.id === product)!
      return json({ question: await sizeQuestion(env.AI, `${title}. ${item.description}`, image) })
    }
    if (step === 'improve') {
      const found = await pair(env, data, product)
      if (found instanceof Response) return found
      const next = await improvePrompt(env.AI, title, found.version.english, found.original, found.result)
      return next ? json(next) : fail('fix', 502)
    }
    const judge = Number(data.judge)
    const count = Number(data.count)
    if (!image || !JUDGES[judge] || !Number.isInteger(count) || count < 2 || count > 10) return fail('bad request', 400)
    const choice = await vote(env.AI, judge, title, image, count)
    return choice ? json(choice) : fail('vote', 502)
  } catch (error) {
    console.error(step, error)
    if (outOfQuota(error)) return fail('daily limit', 429)
    if (needsLicense(error)) return fail('license', 403)
    return fail('model', 502)
  }
}

// id === null возвращает на сайт исходное фото из каталога
async function publish(env: StudioEnv, data: Record<string, unknown>, product: string) {
  const { id } = data
  if (id !== null && !(await versions(env, product)).some((v) => v.id === id)) return fail('not found', 404)
  const map = await published(env)
  if (id === null) delete map[product]
  else map[product] = id as string
  await env.PHOTOS.put('published', JSON.stringify(map))
  return json(map)
}

export async function studio(request: Request, env: StudioEnv) {
  const url = new URL(request.url)
  const { pathname } = url

  if (request.method === 'GET' && pathname === '/api/photos') return json(await published(env))

  const photo = request.method === 'GET' && /^\/api\/photo\/([0-9a-f-]{36})$/.exec(pathname)
  if (photo) {
    const body = await env.PHOTOS.get(`photo:${photo[1]}`, 'arrayBuffer')
    if (!body) return new Response(null, { status: 404 })
    return new Response(body, { headers: { 'content-type': mime(new Uint8Array(body)), 'cache-control': 'public, max-age=31536000, immutable' } })
  }

  if (!pathname.startsWith('/api/studio/')) return new Response(null, { status: 404 })
  if (!env.STUDIO_PASSWORD) return fail('not configured', 503)
  // чтобы пароль нельзя было быстро подобрать
  const key = `studio:${request.headers.get('cf-connecting-ip') ?? 'local'}`
  if (env.STUDIO_LIMIT && !(await env.STUDIO_LIMIT.limit({ key })).success) return fail('too many requests', 429)
  if (!(await sameSecret(decode(request.headers.get('x-studio-key')), env.STUDIO_PASSWORD))) return fail('password', 401)

  if (request.method === 'GET' && pathname === '/api/studio/versions') {
    const product = url.searchParams.get('product') ?? ''
    if (!products.some((p) => p.id === product)) return fail('bad request', 400)
    return json(await versions(env, product))
  }

  if (request.method === 'GET' && pathname === '/api/studio/news-status') return json(await lastRun(env))

  if (request.method !== 'POST' || request.headers.get('origin') !== url.origin) return fail('forbidden', 403)
  if (pathname === '/api/studio/news-run') {
    const run = await startNews(env, 'кнопка')
    return run ? json(run) : fail('already running', 409)
  }
  const raw = await request.text()
  if (raw.length > MAX_IMAGE_CHARS + 10_000) return fail('too large', 413)
  let data: Record<string, unknown>
  try {
    data = Object(JSON.parse(raw)) as Record<string, unknown>
  } catch {
    return fail('bad request', 400)
  }
  const product = products.find((p) => p.id === data.product)?.id
  if (!product) return fail('bad request', 400)

  if (pathname === '/api/studio/generate') {
    // отдельный, более строгий предел: каждое фото расходует квоту Workers AI
    if (env.CONSULTANT_LIMIT && !(await env.CONSULTANT_LIMIT.limit({ key })).success) return fail('too many requests', 429)
    return generate(env, data, product)
  }
  if (pathname === '/api/studio/check' || pathname === '/api/studio/fix') {
    // свой счётчик, чтобы цепочка из 3 попыток не упиралась в предел на создание фото
    if (env.CONSULTANT_LIMIT && !(await env.CONSULTANT_LIMIT.limit({ key: `check:${key}` })).success) return fail('too many requests', 429)
    return pathname === '/api/studio/check' ? check(env, data, product) : fix(env, data, product)
  }
  const step = /^\/api\/studio\/(size|rewrite|improve|vote)$/.exec(pathname)?.[1]
  if (step) {
    if (env.CONSULTANT_LIMIT && !(await env.CONSULTANT_LIMIT.limit({ key: `${step}:${key}` })).success) return fail('too many requests', 429)
    return duel(env, step, data, product)
  }
  if (pathname === '/api/studio/publish') return publish(env, data, product)
  return new Response(null, { status: 404 })
}
