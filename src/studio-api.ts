import type { Product } from './products.ts'

export type Version = { id: string; prompt: string; english: string; created: number; added?: string[] }
export type CheckAnswer = { question: string; answer: 'да' | 'нет'; reason: string }
export type Step = { version: Version; answers?: CheckAnswer[]; line?: string }

const errors: Record<string, string> = {
  password: 'Неверный пароль.',
  'not configured': 'Пароль студии не задан. Добавьте секрет STUDIO_PASSWORD в настройках Worker в Cloudflare.',
  'too many requests': 'Слишком много запросов. Подождите минуту.',
  translate: 'Не получилось перевести промпт. Попробуйте ещё раз.',
  paint: 'Модель не создала фото. Попробуйте ещё раз или измените промпт.',
  check: 'Не получилось проверить фото. Попробуйте ещё раз.',
  'daily limit': 'Дневной лимит Workers AI закончился. Он обновится в 05:00 по Астане.',
  fix: 'Не получилось дописать промпт. Попробуйте ещё раз.',
  rewrite: 'ИИ не смог переписать промпт. Попробуйте ещё раз.',
  vote: 'ответ непонятен, голос не засчитан.',
  license: 'нужно принять лицензию Meta в Cloudflare.',
  model: 'модель не ответила или недоступна.',
  'already running': 'Новости уже собираются. Подождите, пока запуск закончится.',
  'no questions': 'В файле check-questions.txt нет вопросов.',
}
export const explain = (error: unknown) => errors[error instanceof Error ? error.message : ''] ?? 'Что-то пошло не так. Попробуйте ещё раз.'

export async function api<T>(key: string, path: string, body?: unknown): Promise<T> {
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
export async function sourceImage(product: Product) {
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
