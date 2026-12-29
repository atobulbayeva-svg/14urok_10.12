// Что конвейер новостей сохраняет и что показывает страница
export type Candidate = { n: number; title: string; summary: string; link: string; source: string }
export type NewsVote = { model: string; picks: { n: number; reason: string }[]; error?: string }
export type Variant = { image: string; prompt: string; added: string; problem: string; forbidden: boolean }
export type Branch = { name: 'А' | 'Б'; variants: Variant[] }
export type ImageVote = { model: string; winner: string; reason: string }
export type NewsSummary = { id: string; title: string; text: string; image: string; date: number; source: string; link: string; published: boolean }

export type NewsItem = {
  summary: NewsSummary
  sources: { name: string; found: number; error?: string }[]
  candidates: { n: number; title: string; source: string }[]
  votes: NewsVote[]
  chosen: number
  checks: { title: string; text: string; extra: string[] }[]
  branches: Branch[]
  imageVotes: ImageVote[]
  winner: string
}

export type NewsRun = {
  id: string
  by: 'расписание' | 'кнопка'
  started: number
  status: 'running' | 'done' | 'failed'
  step: string
  found: number
  chosen: string[]
  votes: NewsVote[]
}
