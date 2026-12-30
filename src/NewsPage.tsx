import { useEffect, useState, type MouseEvent } from 'react'
import { Card } from '@/components/ui/card.tsx'
import { cn } from '@/lib/utils.ts'
import { Arrow, Branches, Node } from './Graph.tsx'
import type { NewsItem, NewsSummary } from './news-types.ts'
import { photoUrl } from './photos.ts'

type Go = (event: MouseEvent, url: string) => void

const day = (date: number) => new Date(date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })

function useJson<T>(url: string) {
  const [state, setState] = useState<{ url: string; data?: T; failed?: boolean }>({ url })
  useEffect(() => {
    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => setState({ url, data: data as T }))
      .catch(() => setState({ url, failed: true }))
  }, [url])
  return state.url === url ? state : { url }
}

const Source = ({ summary }: { summary: NewsSummary }) => (
  <p className="text-sm text-muted-foreground">
    {day(summary.date)} · Источник: <a className="underline" href={summary.link} target="_blank" rel="noreferrer">{summary.source}</a>
  </p>
)

function List({ go }: { go: Go }) {
  const { data, failed } = useJson<NewsSummary[]>('/api/news')
  if (failed) return <p>Не получилось загрузить новости. Обновите страницу.</p>
  if (!data) return <p>Загружаю…</p>
  if (!data.length) return <p>Новостей пока нет.</p>
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((news) => (
        <li key={news.id}>
          <Card className="h-full gap-3 overflow-hidden p-3">
            {news.image && <img className="aspect-square w-full rounded-md object-cover" src={photoUrl(news.image)} alt="" loading="lazy" />}
            <h2 className="font-semibold">
              <a className="hover:underline" href={`/news/${news.id}`} onClick={(e) => go(e, `/news/${news.id}`)}>{news.title}</a>
            </h2>
            <p className="line-clamp-4 flex-1 text-sm">{news.text}</p>
            <Source summary={news} />
          </Card>
        </li>
      ))}
    </ul>
  )
}

// Весь путь новости: источники → кандидаты → голоса → пересказ и проверка → ветки картинок → победитель
function Path({ item }: { item: NewsItem }) {
  const title = (n: number) => item.candidates.find((c) => c.n === n)?.title ?? `№ ${n}`
  const votesFor = (label: string) => item.imageVotes.filter((v) => v.winner === label).length
  return (
    <section aria-label="Путь новости" className="flex flex-col items-center">
      <h2 className="mb-3 self-start text-2xl font-semibold">Как появилась эта новость</h2>
      <Node title="1. Источники">
        <ul>
          {item.sources.map((s) => <li key={s.name}>{s.name}: {s.error ? 'не открылся' : `свежих новостей ${s.found}`}</li>)}
        </ul>
      </Node>
      <Arrow />
      <Node title={`2. Кандидаты: ${item.candidates.length}`}>
        <ol className="max-h-64 overflow-y-auto">
          {item.candidates.map((c) => (
            <li key={c.n} className={cn(c.n === item.chosen && 'font-semibold')}>{c.n}. {c.title} <span className="text-muted-foreground">({c.source})</span></li>
          ))}
        </ol>
      </Node>
      <Arrow>судьи видят новости без названия источника</Arrow>
      <Node title="3. Голоса с причинами">
        {item.votes.map((vote) => (
          <div key={vote.model}>
            <p className="font-medium">{vote.model}{vote.error ? `: ${vote.error}` : ''}</p>
            <ul>
              {vote.picks.map((pick) => (
                <li key={pick.n} className={cn(pick.n === item.chosen && 'font-semibold')}>№ {pick.n} {title(pick.n)} — {pick.reason}</li>
              ))}
            </ul>
          </div>
        ))}
      </Node>
      <Arrow>выбрана № {item.chosen}</Arrow>
      <Node title="4. Пересказ и проверка">
        {item.checks.map((check, i) => (
          <div key={i}>
            <p className="font-medium">Попытка {i + 1}: {check.title}</p>
            <p>{check.text}</p>
            <p className={check.extra.length ? 'text-red-700 dark:text-red-400' : 'text-green-700 dark:text-green-400'}>
              {check.extra.length ? `Нет в источнике: ${check.extra.join('; ')}` : 'Лишнего по сравнению с источником нет.'}
            </p>
          </div>
        ))}
      </Node>
      {item.branches.length > 0 && (
        <>
          <Arrow>5. Картинка без исходного фото</Arrow>
          <div className="w-full">
            <Branches
              branches={item.branches.map((branch) => ({
                title: `Ветка ${branch.name}`,
                steps: branch.variants.map((variant, i) => ({
                  key: variant.image,
                  edge: i ? variant.added || 'тот же промпт, ещё один вариант' : branch.name === 'А' ? 'простой промпт' : 'подробный промпт',
                  node: (
                    <Node title={`${branch.name}${i + 1} · голосов: ${votesFor(`${branch.name}${i + 1}`)}`}>
                      <img className="aspect-square w-full rounded-md object-cover" src={photoUrl(variant.image)} alt={`Вариант ${branch.name}${i + 1}`} loading="lazy" />
                      {variant.forbidden && <p className="text-red-700 dark:text-red-400">Есть лица, логотипы или надписи: в голосовании не участвует.</p>}
                      {variant.problem && <p>Что не понравилось: {variant.problem}</p>}
                      <details><summary>Промпт</summary><p className="whitespace-pre-line text-muted-foreground">{variant.prompt}</p></details>
                    </Node>
                  ),
                })),
              }))}
            />
          </div>
          <Arrow />
          <Node title={`6. Победитель: ${item.winner || 'не выбран'}`}>
            {item.imageVotes.map((v) => <p key={v.model}><span className="font-medium">{v.model}{v.winner ? `: ${v.winner}` : ''}.</span> {v.reason}</p>)}
            {item.summary.image && <img className="aspect-square w-full max-w-sm self-center rounded-md object-cover" src={photoUrl(item.summary.image)} alt="Картинка новости" />}
          </Node>
        </>
      )}
    </section>
  )
}

function One({ id }: { id: string }) {
  const { data, failed } = useJson<NewsItem>(`/api/news/${id}`)
  if (failed) return <p>Такой новости нет.</p>
  if (!data) return <p>Загружаю…</p>
  const { summary } = data
  return (
    <div className="flex flex-col gap-8">
      <article className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{summary.title}</h1>
        {summary.image && <img className="aspect-square w-full max-w-md rounded-xl object-cover" src={photoUrl(summary.image)} alt="" />}
        <p>{summary.text}</p>
        <Source summary={summary} />
      </article>
      {data.sources.length > 0 && <Path item={data} />}
    </div>
  )
}

export function NewsPage({ path, go }: { path: string; go: Go }) {
  const id = path.split('/')[2]
  return (
    <main className="mx-auto min-h-[70vh] max-w-4xl px-4 py-8 md:py-12">
      {id ? (
        <>
          <a className="mb-4 inline-block text-sm underline" href="/news" onClick={(e) => go(e, '/news')}>← Все новости</a>
          <One id={id} />
        </>
      ) : (
        <>
          <h1 className="mb-6 text-3xl font-semibold tracking-tight md:text-4xl">Новости</h1>
          <List go={go} />
        </>
      )}
    </main>
  )
}
