import { CheckIcon, DownloadIcon } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Badge } from '@/components/ui/badge.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card } from '@/components/ui/card.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import { cn } from '@/lib/utils.ts'
import { heroes } from './heroes.ts'
import { photoUrl, setPublished, usePublished } from './photos.ts'
import { ProductPhoto } from './ProductPhoto.tsx'
import { products, type Product } from './products.ts'

type Version = { id: string; prompt: string; english: string; created: number; added?: string[] }
type CheckAnswer = { question: string; answer: 'да' | 'нет'; reason: string }
type Step = { version: Version; answers?: CheckAnswer[]; line?: string }

const MAX_ATTEMPTS = 3

const errors: Record<string, string> = {
  password: 'Неверный пароль.',
  'not configured': 'Пароль студии не задан. Добавьте секрет STUDIO_PASSWORD в настройках Worker в Cloudflare.',
  'too many requests': 'Слишком много запросов. Подождите минуту.',
  translate: 'Не получилось перевести промпт. Попробуйте ещё раз.',
  paint: 'Модель не создала фото. Попробуйте ещё раз или измените промпт.',
  check: 'Не получилось проверить фото. Попробуйте ещё раз.',
  'daily limit': 'Дневной лимит Workers AI закончился. Он обновится в 05:00 по Астане.',
  fix: 'Не получилось дописать промпт. Попробуйте ещё раз.',
  'no questions': 'В файле check-questions.txt нет вопросов.',
}
const explain = (error: unknown) => errors[error instanceof Error ? error.message : ''] ?? 'Что-то пошло не так. Попробуйте ещё раз.'

async function api<T>(key: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/studio/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-studio-key': encodeURIComponent(key), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`)
  return data as T
}

// Исходное фото так, как оно видно в карточке, в JPEG меньше 512×512
async function sourceImage(product: Product) {
  const res = await fetch(product.photo, { cache: 'reload' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const bitmap = await createImageBitmap(await res.blob())
  const size = 511
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, size, size)
  const fit = product.fit === 'contain' ? Math.min : Math.max
  const scale = fit(size / bitmap.width, size / bitmap.height)
  const width = bitmap.width * scale
  const height = bitmap.height * scale
  context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height)
  return canvas.toDataURL('image/jpeg', 0.92).split(',')[1]
}

function Login({ onLogin }: { onLogin: (key: string) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await api(value, `versions?product=${products[0].id}`)
      onLogin(value)
    } catch (e) {
      setError(explain(e))
    }
  }

  return (
    <form className="mx-auto flex max-w-sm flex-col gap-4" onSubmit={submit}>
      <p className="text-sm text-muted-foreground">Страница только для хозяина магазина.</p>
      <div className="grid gap-2">
        <Label htmlFor="studio-key">Пароль студии</Label>
        <Input id="studio-key" type="password" required autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} />
      </div>
      <Button type="submit">Войти</Button>
      {error && <Alert>{error}</Alert>}
    </form>
  )
}

const PublishedBadge = () => (
  <Badge className="bg-green-700 text-white"><CheckIcon /> Опубликовано</Badge>
)

const Answers = ({ list }: { list: CheckAnswer[] }) => (
  <ul role="status" className="flex flex-col gap-2 text-sm empty:hidden">
    {list.map((item, i) => (
      <li key={i}>
        <p className="font-medium">
          {item.question}{' '}
          <span className={item.answer === 'да' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}>{item.answer === 'да' ? 'Да' : 'Нет'}</span>
        </p>
        <p className="text-muted-foreground">{item.reason}</p>
      </li>
    ))}
  </ul>
)

// Кнопка «Проверить» и ответы модели под картинкой
function Check({ accessKey, product, version }: { accessKey: string; product: Product; version: Version }) {
  const [answers, setAnswers] = useState<CheckAnswer[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function check() {
    setBusy(true)
    setError('')
    setAnswers([])
    try {
      const image = await sourceImage(product)
      setAnswers(await api<CheckAnswer[]>(accessKey, 'check', { product: product.id, id: version.id, image }))
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Answers list={answers} />
      {error && <Alert>{error}</Alert>}
      <Button variant="outline" disabled={busy} onClick={check}>{busy ? 'Проверяю…' : 'Проверить'}</Button>
    </div>
  )
}

function Workshop({ accessKey, product }: { accessKey: string; product: Product }) {
  const current = usePublished()[product.id]
  const [versions, setVersions] = useState<Version[]>([])
  const [prompt, setPrompt] = useState('')
  const [hero, setHero] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // что только что сделали с фото на сайте
  const [notice, setNotice] = useState('')
  // шаги «Создать с проверкой» и что происходит сейчас
  const [steps, setSteps] = useState<Step[]>([])
  const [progress, setProgress] = useState('')
  // если открыли другой товар, цепочку не продолжаем и квоту не тратим
  const open = useRef(true)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  useEffect(() => {
    api<Version[]>(accessKey, `versions?product=${product.id}`)
      .then(setVersions)
      .catch((e) => setError(explain(e)))
  }, [accessKey, product.id])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  // flux рисует → gemma проверяет → на «нет» дописывает строку в промпт → flux рисует снова
  async function createChecked() {
    const image = await sourceImage(product)
    let request: object = { prompt, hero }
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && open.current; attempt++) {
      const say = (what: string) => setProgress(`Попытка ${attempt} из ${MAX_ATTEMPTS}: ${what}`)
      const update = (change: Partial<Step>) => setSteps((list) => list.map((step, i) => (i === attempt - 1 ? { ...step, ...change } : step)))

      say('рисую…')
      const version = await api<Version>(accessKey, 'generate', { product: product.id, image, ...request })
      setVersions((list) => [...list, version])
      setSteps((list) => [...list, { version }])
      if (!open.current) return

      say('проверяю…')
      const answers = await api<CheckAnswer[]>(accessKey, 'check', { product: product.id, id: version.id, image })
      update({ answers })
      const failed = answers.filter((a) => a.answer === 'нет')
      if (!failed.length) return setProgress(`Готово: попытка ${attempt} прошла проверку.`)
      if (attempt === MAX_ATTEMPTS) return setProgress(`Сделано ${MAX_ATTEMPTS} попытки, замечания остались. Выберите лучшую версию сами.`)
      if (!open.current) return

      say('дописываю промпт…')
      const line = await api<{ en: string; ru: string }>(accessKey, 'fix', { product: product.id, id: version.id, failed })
      update({ line: line.ru })
      request = { from: version.id, line: line.en, note: line.ru }
    }
  }

  const create = (event: FormEvent) => {
    event.preventDefault()
    const checked = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'checked'
    setSteps([])
    setProgress('')
    run(async () => {
      if (checked) {
        try {
          return await createChecked()
        } catch (e) {
          setProgress('Цепочка остановилась из-за ошибки.')
          throw e
        }
      }
      const image = await sourceImage(product)
      const version = await api<Version>(accessKey, 'generate', { product: product.id, prompt, hero, image })
      setVersions((list) => [...list, version])
    })
  }

  const publish = (id: string | null, done: string) =>
    run(async () => {
      setPublished(await api<Record<string, string>>(accessKey, 'publish', { product: product.id, id }))
      setNotice(done)
    })

  const number = versions.findIndex((v) => v.id === current) + 1

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={create}>
        <div className="grid gap-2">
          <Label htmlFor="studio-hero">Общий стиль «Скульптура»</Label>
          <select id="studio-hero" className="h-9 max-w-sm rounded-md border bg-background px-3 text-sm" value={hero} onChange={(e) => setHero(e.target.value)}>
            <option value="">Без стиля, только мой промпт</option>
            {['Поэты', 'Бии', 'Литературные герои'].map((group) => (
              <optgroup key={group} label={group}>
                {heroes.filter((h) => h.group === group).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="studio-prompt">{hero ? 'Дополнительные пожелания (необязательно)' : `Что сделать с фото «${product.title}»`}</Label>
          <Textarea id="studio-prompt" required={!hero} maxLength={500} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Например: поставь на светлый деревянный стол, мягкий дневной свет, сам товар не меняй" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={busy || (!hero && !prompt.trim())}>{busy ? 'Подождите…' : 'Создать'}</Button>
          <Button type="submit" value="checked" size="lg" variant="outline" disabled={busy || (!hero && !prompt.trim())}>Создать с проверкой</Button>
        </div>
        {error && <Alert>{error}</Alert>}
      </form>

      {(progress || steps.length > 0) && (
        <section aria-label="Шаги проверки" className="flex flex-col gap-3">
          <p role="status" className="text-sm font-semibold">{progress}</p>
          <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.version.id}>
                <Card className="h-full gap-3 overflow-hidden p-3">
                  <strong className="text-sm">Попытка {i + 1}</strong>
                  <div className="aspect-square overflow-hidden rounded-md border bg-neutral-100">
                    <img className="size-full object-cover" src={photoUrl(step.version.id)} alt={`Попытка ${i + 1}`} />
                  </div>
                  {step.answers && <Answers list={step.answers} />}
                  {step.line && <p className="rounded-md bg-muted p-2 text-sm"><span className="font-medium">Дописано в промпт:</span> {step.line}</p>}
                </Card>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div role="status" className="flex flex-col gap-1 rounded-xl border p-4 text-sm">
        <p className="font-semibold">
          Сейчас на сайте: {!current ? 'исходное фото' : number ? `версия ${number}` : 'новая версия'}
        </p>
        {notice && (
          <p className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <CheckIcon className="size-4 shrink-0" /> {notice} Посетители увидят изменение примерно через минуту.
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card className={cn('gap-3 overflow-hidden p-3', !current && 'border-green-600 ring-2 ring-green-600')}>
          <div className="aspect-square overflow-hidden rounded-md border bg-neutral-100">
            <img className={cn('size-full', product.fit === 'contain' ? 'object-contain p-[6%] mix-blend-multiply' : 'object-cover')} src={product.photo} alt={`Исходное фото: ${product.title}`} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <strong className="text-sm">Исходное фото</strong>
            {!current && <PublishedBadge />}
          </div>
          {current && <Button variant="outline" disabled={busy} onClick={() => publish(null, 'Исходное фото возвращено на сайт.')}>Вернуть на сайт</Button>}
        </Card>

        {[...versions].reverse().map((version, i) => (
          <Card key={version.id} className={cn('gap-3 overflow-hidden p-3', current === version.id && 'border-green-600 ring-2 ring-green-600')}>
            <div className="aspect-square overflow-hidden rounded-md border bg-neutral-100">
              <img className="size-full object-cover" src={photoUrl(version.id)} alt={`Версия ${versions.length - i}: ${version.prompt}`} />
            </div>
            <Check accessKey={accessKey} product={product} version={version} />
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm">Версия {versions.length - i}</strong>
              {current === version.id && <PublishedBadge />}
            </div>
            <div className="flex-1 text-sm">
              <p>{version.prompt}</p>
              {version.added?.map((line, n) => <p key={n}>Дописано: {line}</p>)}
              <p className="whitespace-pre-line text-muted-foreground">Перевод: {version.english}</p>
            </div>
            <Button asChild variant="outline">
              <a href={photoUrl(version.id)} download={`${product.id}-${versions.length - i}.jpg`}><DownloadIcon /> Скачать</a>
            </Button>
            <Button disabled={busy || current === version.id} onClick={() => publish(version.id, `Версия ${versions.length - i} опубликована на сайте.`)}>
              {current === version.id ? <><CheckIcon /> Размещено на сайте</> : 'Заменить на сайте'}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  )
}

export function StudioPage() {
  const [key, setKey] = useState(() => sessionStorage.getItem('studio-key') ?? '')
  const [selected, setSelected] = useState(products[0].id)
  const product = products.find((p) => p.id === selected)!

  function login(value: string) {
    sessionStorage.setItem('studio-key', value)
    setKey(value)
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-8 md:py-12">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Фотостудия</h1>
        {key && <Button variant="outline" size="sm" onClick={() => login('')}>Выйти</Button>}
      </div>

      {!key ? (
        <Login onLogin={login} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <ul aria-label="Товары" className="flex gap-2 overflow-x-auto pb-2 lg:max-h-[70vh] lg:flex-col lg:overflow-y-auto">
            {products.map((p) => (
              <li key={p.id} className="shrink-0">
                <Button variant={p.id === selected ? 'default' : 'outline'} aria-pressed={p.id === selected} className="h-auto w-full justify-start gap-3 py-2" onClick={() => setSelected(p.id)}>
                  <span className="size-10 shrink-0 overflow-hidden rounded-md bg-neutral-100"><ProductPhoto product={p} /></span>
                  {p.title}
                </Button>
              </li>
            ))}
          </ul>
          <Workshop key={product.id} accessKey={key} product={product} />
        </div>
      )}
    </main>
  )
}
