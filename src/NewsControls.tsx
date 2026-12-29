import { useEffect, useState } from 'react'
import { Alert } from '@/components/ui/alert.tsx'
import { Button } from '@/components/ui/button.tsx'
import type { NewsRun } from './news-types.ts'
import { api, explain } from './studio-api.ts'

// Кнопка запуска новостей и что сейчас делает сервер; вкладку можно закрыть
export function NewsControls({ accessKey }: { accessKey: string }) {
  const [run, setRun] = useState<NewsRun | null>(null)
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const running = run?.status === 'running'

  useEffect(() => {
    const load = () => api<NewsRun | null>(accessKey, 'news-status').then(setRun).catch(() => {})
    load()
    if (!running) return
    const timer = setInterval(load, 10_000)
    return () => clearInterval(timer)
  }, [accessKey, running])

  async function start() {
    setStarting(true)
    setError('')
    try {
      setRun(await api<NewsRun>(accessKey, 'news-run', {}))
    } catch (e) {
      setError(explain(e))
    } finally {
      setStarting(false)
    }
  }

  return (
    <section aria-label="Новости" className="mb-6 flex flex-col gap-2 rounded-xl border p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">Новости</h2>
        <Button variant="outline" disabled={starting || running} onClick={start}>Собрать новости сейчас</Button>
        <a className="underline" href="/news" target="_blank" rel="noreferrer">Страница новостей</a>
      </div>
      <p className="text-muted-foreground">Один запуск — 3 новости и до половины дневного лимита Workers AI. Сам запускается раз в день в 08:00 по Астане.</p>
      {run && (
        <p role="status">
          Последний запуск ({run.by}, {new Date(run.started).toLocaleString('ru-RU')}): {run.step}. Нашлось новостей: {run.found}.
          {run.chosen.length > 0 && ` Выбраны: ${run.chosen.join(' · ')}`}
        </p>
      )}
      {error && <Alert>{error}</Alert>}
    </section>
  )
}
