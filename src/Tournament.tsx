import { useEffect, useRef, useState } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card } from '@/components/ui/card.tsx'
import { cn } from '@/lib/utils.ts'
import { photoUrl } from './photos.ts'
import type { Product } from './products.ts'
import { api, explain, sourceImage, type Version } from './studio-api.ts'

// Турнир картинок: две ветки вариантов, потом три зрячие модели голосуют за лучший
type Branch = 'А' | 'Б'
type Entry = { branch: Branch; version: Version; problem?: string }
type Vote = { model: string; winner?: number; reason: string }
type Result = { entries: Entry[]; votes: Vote[]; rewritten: string }

const MODELS = ['Gemma 4 26B', 'Llama 4 Scout', 'Llama 3.2 11B Vision']
const BRANCHES: Record<Branch, string> = { А: 'ваш промпт', Б: 'промпт, переписанный ИИ' }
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
  const [extra, setExtra] = useState(2)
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
      const make = async (branch: Branch, request: object, problem?: string) => {
        stopIfClosed()
        const version = await api<Version>(accessKey, 'generate', { product: product.id, image, ...request })
        onVersion(version)
        state.entries.push({ branch, version, problem })
        save()
        return version
      }

      setProgress('Рисую А: ваш промпт как есть…')
      const a = await make('А', { prompt, hero })
      setProgress('ИИ переписывает промпт для Б…')
      state.rewritten = (await api<{ prompt: string }>(accessKey, 'rewrite', { product: product.id, prompt, image })).prompt
      save()
      setProgress('Рисую Б…')
      const b = await make('Б', { prompt: state.rewritten, hero })

      for (const [branch, first] of [['А', a], ['Б', b]] as const) {
        let previous = first
        try {
          for (let n = 1; n <= extra; n++) {
            stopIfClosed()
            setProgress(`Ветка ${branch}: вариант ${n + 1} из ${extra + 1}…`)
            const next = await api<{ problem: string; en: string; ru: string }>(accessKey, 'improve', { product: product.id, id: previous.id, image })
            previous = await make(branch, { from: previous.id, line: next.en, note: next.ru }, next.problem)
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
      <p className="text-sm text-muted-foreground">Берёт промпт и стиль из формы выше. Две ветки, в конце голосуют три модели.</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          Новых вариантов в ветке
          <select className="h-9 rounded-md border bg-background px-2" value={extra} onChange={(e) => setExtra(Number(e.target.value))}>
            {[2, 3, 4].map((n) => <option key={n}>{n}</option>)}
          </select>
        </label>
        <Button type="button" disabled={busy || (!hero && !prompt.trim())} onClick={run}>Начать турнир ({2 + 2 * extra} картинок)</Button>
      </div>
      {progress && <p role="status" className="text-sm font-semibold">{progress}</p>}
      {error && <Alert>{error}</Alert>}

      {votes.length > 0 && (
        <div className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm">
          <p className="font-semibold">
            {!leaders.length ? 'Ни один голос не засчитан.' : leaders.length === 1 ? `Победитель: ${label(entries, leaders[0])} (${BRANCHES[entries[leaders[0]].branch]})` : `Ничья: ${leaders.map((i) => label(entries, i)).join(', ')}`}
          </p>
          {best > 0 && <p>Счёт голосов: {score.flatMap((n, i) => (n ? [`${label(entries, i)} — ${n}`] : [])).join(', ')}</p>}
          <ul className="flex flex-col gap-1">
            {votes.map((v) => (
              <li key={v.model}>
                <span className="font-medium">{v.model}{v.winner ? `: ${label(entries, v.winner - 1)}` : ''}.</span> {v.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(['А', 'Б'] as const).map((branch) => entries.some((e) => e.branch === branch) && (
        <div key={branch} className="flex flex-col gap-2">
          <h3 className="font-semibold">Ветка {branch}: {BRANCHES[branch]}</h3>
          {branch === 'Б' && <p className="text-sm">Переписанный промпт: {rewritten}</p>}
          <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry, i) => entry.branch === branch && (
              <li key={entry.version.id}>
                <Card className={cn('h-full gap-2 overflow-hidden p-3', leaders.includes(i) && 'border-green-600 ring-2 ring-green-600')}>
                  <strong className="text-sm">{label(entries, i)} · голосов: {score[i]}</strong>
                  <img className="aspect-square w-full rounded-md border object-cover" src={photoUrl(entry.version.id)} alt={`Вариант ${label(entries, i)}`} />
                  {entry.problem && <p className="text-sm"><span className="font-medium">Что было не так:</span> {entry.problem}</p>}
                  <div className="text-sm">
                    <p><span className="font-medium">Промпт:</span> {entry.version.prompt}</p>
                    {entry.version.added?.map((line, n) => <p key={n}>Дописано: {line}</p>)}
                    <p className="whitespace-pre-line text-muted-foreground">{entry.version.english}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  )
}
