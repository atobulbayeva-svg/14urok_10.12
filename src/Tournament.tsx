import { useEffect, useRef, useState } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Input } from '@/components/ui/input.tsx'
import { cn } from '@/lib/utils.ts'
import { Arrow, Branches, Node } from './Graph.tsx'
import { photoUrl } from './photos.ts'
import type { Product } from './products.ts'
import { api, explain, sourceImage, type Version } from './studio-api.ts'

// Турнир картинок: две ветки вариантов, потом три зрячие модели голосуют за лучший
type Branch = 'А' | 'Б'
type Entry = { branch: Branch; version: Version; problem?: string }
type Vote = { model: string; winner?: number; reason: string }
type Result = { entries: Entry[]; votes: Vote[]; rewritten: string; size?: string }
type Improve = { good: boolean; problem: string; en: string; ru: string }

const MODELS = ['Gemma 4 26B', 'Llama 4 Scout', 'Llama 3.2 11B Vision']
const BRANCHES: Record<Branch, string> = { А: 'ваш промпт', Б: 'промпт, переписанный ИИ' }
// в ветке от 2 до 4 вариантов: дальше 2-го идём, только пока модели не нравится
const MIN_VARIANTS = 2
const MAX_VARIANTS = 4
const EMPTY: Result = { entries: [], votes: [], rewritten: '' }

// номер внутри ветки: А1, А2, Б1…
const label = (entries: Entry[], i: number) => entries[i].branch + entries.slice(0, i + 1).filter((e) => e.branch === entries[i].branch).length

// Все картинки на одном листе: модели, которые принимают только одно фото, тоже увидят все варианты
async function contactSheet(original: string, entries: Entry[]) {
  const sources = [`data:image/jpeg;base64,${original}`, ...entries.map((e) => photoUrl(e.version.id))]
  const images = await Promise.all(sources.map(async (src) => createImageBitmap(await (await fetch(src)).blob())))
  const tile = 360
  const bar = 44
  const columns = 4
  const canvas = document.createElement('canvas')
  canvas.width = columns * tile
  canvas.height = Math.ceil(images.length / columns) * (tile + bar)
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'
  context.font = 'bold 32px sans-serif'
  images.forEach((image, i) => {
    const x = (i % columns) * tile
    const y = Math.floor(i / columns) * (tile + bar)
    context.fillText(i ? String(i) : 'ORIGINAL', x + 12, y + 34)
    context.drawImage(image, x + 4, y + bar, tile - 8, tile - 8)
  })
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1]
}

function saved(product: string): Result {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(`tournament:${product}`) ?? '{}') as Partial<Result>) }
  } catch {
    return EMPTY
  }
}

type Props = {
  accessKey: string
  product: Product
  prompt: string
  hero: string
  busy: boolean
  onBusy: (busy: boolean) => void
  onVersion: (version: Version) => void
}

export function Tournament({ accessKey, product, prompt, hero, busy, onBusy, onVersion }: Props) {
  const [result, setResult] = useState(() => saved(product.id))
  // вопрос о размере и то, как на него ответить
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const reply = useRef<(value: string) => void>(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  // если открыли другой товар, турнир не продолжаем и квоту не тратим
  const open = useRef(true)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  async function run() {
    onBusy(true)
    setError('')
    const state: Result = { entries: [], votes: [], rewritten: '' }
    // результат переживает перезагрузку страницы в этом браузере
    const save = () => {
      setResult({ ...state, entries: [...state.entries], votes: [...state.votes] })
      localStorage.setItem(`tournament:${product.id}`, JSON.stringify(state))
    }
    const stopIfClosed = () => {
      if (!open.current) throw new Error('closed')
    }
    try {
      save()
      const image = await sourceImage(product)
      setProgress('ИИ смотрит, понятен ли размер товара…')
      const size = (await api<{ question: string }>(accessKey, 'size', { product: product.id, image })).question
      let wishes = prompt
      if (size) {
        setProgress('Турнир ждёт вашего ответа.')
        setAnswer('')
        setQuestion(size)
        const value = await new Promise<string>((resolve) => (reply.current = resolve))
        setQuestion('')
        stopIfClosed()
        state.size = `${size} — ${value}`
        wishes = [prompt, `Размер товара: ${value}`].filter(Boolean).join('. ')
        save()
      }
      const make = async (branch: Branch, request: object, problem?: string) => {
        stopIfClosed()
        const version = await api<Version>(accessKey, 'generate', { product: product.id, image, ...request })
        onVersion(version)
        state.entries.push({ branch, version, problem })
        save()
        return version
      }

      setProgress('Рисую А: ваш промпт как есть…')
      const a = await make('А', { prompt: wishes, hero })
      setProgress('ИИ переписывает промпт для Б…')
      state.rewritten = (await api<{ prompt: string }>(accessKey, 'rewrite', { product: product.id, prompt: wishes, image })).prompt
      save()
      setProgress('Рисую Б…')
      const b = await make('Б', { prompt: state.rewritten, hero })

      for (const [branch, first] of [['А', a], ['Б', b]] as const) {
        let previous = first
        try {
          for (let count = 1; count < MAX_VARIANTS; count++) {
            stopIfClosed()
            setProgress(`Ветка ${branch}: смотрю на вариант ${count}…`)
            const next = await api<Improve>(accessKey, 'improve', { product: product.id, id: previous.id, image })
            if (next.good && count >= MIN_VARIANTS) break
            setProgress(`Ветка ${branch}: рисую вариант ${count + 1}…`)
            previous = next.good
              ? await make(branch, { from: previous.id, line: 'One more take of the same idea.', note: 'тот же промпт, ещё один вариант' })
              : await make(branch, { from: previous.id, line: next.en, note: next.ru }, next.problem)
          }
        } catch (e) {
          // лимит или закрытая страница останавливают всё, другая ошибка — только эту ветку
          if (!(e instanceof Error) || ['daily limit', 'closed'].includes(e.message)) throw e
          setError(`Ветка ${branch} остановилась раньше. ${explain(e)}`)
        }
      }

      const sheet = await contactSheet(image, state.entries)
      for (const [judge, model] of MODELS.entries()) {
        stopIfClosed()
        setProgress(`Голосует ${model}…`)
        try {
          const choice = await api<{ winner: number; reason: string }>(accessKey, 'vote', { product: product.id, judge, count: state.entries.length, image: sheet })
          state.votes.push({ model, ...choice })
        } catch (e) {
          state.votes.push({ model, reason: `Не проголосовала: ${explain(e)}` })
        }
        save()
      }
      setProgress('Турнир окончен.')
    } catch (e) {
      setProgress('Турнир остановился из-за ошибки.')
      setError(explain(e))
    } finally {
      onBusy(false)
    }
  }

  const { entries, votes, rewritten } = result
  const score = entries.map((_, i) => votes.filter((v) => v.winner === i + 1).length)
  const best = Math.max(0, ...score)
  const leaders = score.flatMap((n, i) => (best && n === best ? [i] : []))

  return (
    <section aria-label="Турнир картинок" className="flex flex-col gap-3 rounded-xl border p-4">
      <h2 className="text-xl font-semibold">Турнир картинок</h2>
      <p className="text-sm text-muted-foreground">Берёт промпт и стиль из формы выше. Две ветки по 2–4 варианта: ветка останавливается, когда модели всё нравится. В конце голосуют три модели.</p>
      <Button type="button" className="self-start" disabled={busy || (!hero && !prompt.trim())} onClick={run}>Начать турнир (4–8 картинок)</Button>
      {progress && <p role="status" className="text-sm font-semibold">{progress}</p>}
      {question && (
        <form
          className="flex flex-col gap-2 rounded-md border p-3 text-sm"
          onSubmit={(e) => {
            e.preventDefault()
            reply.current?.(answer.trim())
          }}
        >
          <label htmlFor="tournament-size" className="font-medium">{question}</label>
          <Input id="tournament-size" required maxLength={100} value={answer} onChange={(e) => setAnswer(e.target.value)} />
          <Button type="submit" className="self-start">Ответить</Button>
        </form>
      )}
      {error && <Alert>{error}</Alert>}

      {entries.length > 0 && (
        <div className="flex flex-col items-center">
          <div className="w-40">
            <Node title="Исходное фото">
              <img className="aspect-square w-full rounded-md object-contain" src={product.photo} alt={`Исходное фото: ${product.title}`} />
            </Node>
          </div>
          <Arrow>{result.size}</Arrow>
          <div className="w-full">
            <Branches
              branches={(['А', 'Б'] as const).map((branch) => ({
                title: `Ветка ${branch}: ${BRANCHES[branch]}`,
                steps: entries.flatMap((entry, i) => entry.branch !== branch ? [] : [{
                  key: entry.version.id,
                  edge: entry.problem || entry.version.added?.length ? entry.version.added?.at(-1) : branch === 'А' ? prompt || 'стиль «Скульптура»' : rewritten,
                  node: (
                    <div className={cn('w-full rounded-xl', leaders.includes(i) && 'ring-2 ring-green-600')}>
                      <Node title={`${label(entries, i)} · голосов: ${score[i]}`}>
                        <img className="aspect-square w-full rounded-md border object-cover" src={photoUrl(entry.version.id)} alt={`Вариант ${label(entries, i)}`} />
                        {entry.problem && <p><span className="font-medium">Что было не так:</span> {entry.problem}</p>}
                        <details><summary>Промпт</summary><p className="whitespace-pre-line text-muted-foreground">{entry.version.english}</p></details>
                      </Node>
                    </div>
                  ),
                }]),
              }))}
            />
          </div>
          {votes.length > 0 && (
            <>
              <Arrow>голоса судей</Arrow>
              <Node title={!leaders.length ? 'Ни один голос не засчитан.' : leaders.length === 1 ? `Победитель: ${label(entries, leaders[0])} (${BRANCHES[entries[leaders[0]].branch]})` : `Ничья: ${leaders.map((i) => label(entries, i)).join(', ')}`}>
                {best > 0 && <p>Счёт голосов: {score.flatMap((n, i) => (n ? [`${label(entries, i)} — ${n}`] : [])).join(', ')}</p>}
                {votes.map((v) => (
                  <p key={v.model}><span className="font-medium">{v.model}{v.winner ? `: ${label(entries, v.winner - 1)}` : ''}.</span> {v.reason}</p>
                ))}
              </Node>
            </>
          )}
        </div>
      )}
    </section>
  )
}
