import { useSyncExternalStore } from 'react'

// Фото, заменённые в Фотостудии: id товара → id версии
let published: Record<string, string> = {}
const listeners = new Set<() => void>()

export const photoUrl = (version: string) => `/api/photo/${version}`

export function setPublished(map: Record<string, string>) {
  published = map
  listeners.forEach((listener) => listener())
}

// если сервер не ответил, на сайте остаются фото из каталога
fetch('/api/photos')
  .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
  .then((map) => setPublished(map as Record<string, string>))
  .catch(() => {})

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const usePublished = () => useSyncExternalStore(subscribe, () => published)
