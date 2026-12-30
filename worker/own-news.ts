// Новости самого магазина: пишутся вручную и идут в общем списке вместе с новостями из источников
import type { NewsItem, NewsSummary } from '../src/news-types.ts'

export const ownNews: NewsSummary[] = [
  {
    // id в виде UUID: по такому адресу открывается страница новости
    id: '00000000-0000-4000-8000-000020261230',
    title: 'Скоро Новый год: поторопитесь с подарками',
    text: 'До Нового года остались считаные дни. Если вы ещё не выбрали подарки для коллег, партнёров и клиентов, не откладывайте: загляните в наш каталог и напишите нам в WhatsApp, подскажем, что можно успеть.',
    image: '',
    date: Date.UTC(2026, 11, 30, 7),
    source: 'Tamga',
    link: '/#catalog',
    published: true,
  },
]

// у своей новости нет пути отбора, поэтому все его части пустые
export const ownItem = (id: string): NewsItem | undefined => {
  const summary = ownNews.find((news) => news.id === id)
  return summary && { summary, sources: [], candidates: [], votes: [], chosen: 0, checks: [], branches: [], imageVotes: [], winner: '' }
}
