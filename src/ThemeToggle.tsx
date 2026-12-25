import { useState } from 'react'

export function ThemeToggle() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? 'light')
  const dark = theme === 'dark'

  function toggle() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('theme', next)
    } catch {
      // тема переключится и без сохранения
    }
    setTheme(next)
  }

  const label = dark ? 'Включить светлую тему' : 'Включить тёмную тему'
  return (
    <button className="theme-toggle" type="button" onClick={toggle} aria-label={label} title={label}>
      {dark ? '☀' : '☾'}
    </button>
  )
}
