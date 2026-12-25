import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)
  const [name, setName] = useState('неизвестно')

  async function loadName() {
    try {
      const res = await fetch('/api/')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as { name: string }
      setName(data.name)
    } catch {
      setName('ошибка запроса')
    }
  }

  return (
    <main>
      <h1>React + Vite + Cloudflare</h1>
      <button onClick={() => setCount((c) => c + 1)}>Счётчик: {count}</button>
      <button onClick={loadName}>Имя из API: {name}</button>
    </main>
  )
}

export default App
