import { useEffect, useState } from 'react'
import { products, type Category } from './products.ts'

type Cart = Record<string, number>
type Filter = Category | 'Все'

const filters: Filter[] = ['Все', 'Одежда', 'Посуда', 'Канцелярия', 'Аксессуары']
const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`

function loadCart(): Cart {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem('cart') ?? '{}')
    if (!saved || typeof saved !== 'object') return {}
    const cart: Cart = {}
    for (const [id, qty] of Object.entries(saved)) {
      if (Number.isInteger(qty) && (qty as number) > 0 && products.some((p) => p.id === id)) {
        cart[id] = qty as number
      }
    }
    return cart
  } catch {
    return {}
  }
}

function App() {
  const [filter, setFilter] = useState<Filter>('Все')
  const [cart, setCart] = useState<Cart>(loadCart)
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem('cart', JSON.stringify(cart))
    } catch {
      // корзина работает и без сохранения
    }
  }, [cart])

  const visible = products.filter((p) => filter === 'Все' || p.category === filter)
  const items = products.filter((p) => cart[p.id])
  const count = items.reduce((sum, p) => sum + cart[p.id], 0)
  const total = items.reduce((sum, p) => sum + cart[p.id] * p.price, 0)

  function change(id: string, delta: number) {
    setStatus('')
    setCart((current) => {
      const next = { ...current, [id]: (current[id] ?? 0) + delta }
      if (next[id] <= 0) delete next[id]
      return next
    })
  }

  async function copyOrder() {
    const lines = items.map((p) => `${p.title} × ${cart[p.id]} = ${money(p.price * cart[p.id])}`)
    try {
      await navigator.clipboard.writeText([...lines, `Итого: ${money(total)}`].join('\n'))
      setStatus('Заказ скопирован')
    } catch {
      setStatus('Не удалось скопировать')
    }
  }

  return (
    <>
      <header className="header">
        <a className="logo" href="#top">🎁 Сувенирка</a>
        <nav>
          <a href="#catalog">Каталог</a>
          <a href="#branding">Брендирование</a>
        </nav>
        <button className="primary" onClick={() => setOpen(true)}>Корзина · {count}</button>
      </header>

      <section className="hero" id="top">
        <h1>Сувениры с вашим логотипом</h1>
        <p>Одежда, посуда, канцелярия и подарки для команды, клиентов и мероприятий.</p>
        <a className="primary" href="#catalog">Смотреть каталог</a>
      </section>

      <main>
        <section id="catalog">
          <h2>Каталог</h2>
          <div className="filters">
            {filters.map((f) => (
              <button key={f} className={f === filter ? 'chip active' : 'chip'} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>
          <div className="grid">
            {visible.map((p) => (
              <article className="card" key={p.id}>
                <div className="picture" style={{ background: p.color }} aria-hidden="true">{p.icon}</div>
                <h3>{p.title}</h3>
                <p>{p.description}</p>
                <div className="row">
                  <strong>{money(p.price)}</strong>
                  <button className="primary" onClick={() => change(p.id, 1)}>
                    {cart[p.id] ? `В корзине: ${cart[p.id]}` : 'В корзину'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="branding">
          <h2>Как мы наносим ваш бренд</h2>
          <ol className="steps">
            <li><strong>Выбираете товары</strong><span>Добавьте нужные позиции и количество в корзину.</span></li>
            <li><strong>Присылаете логотип</strong><span>Подбираем способ: печать, вышивка или гравировка.</span></li>
            <li><strong>Согласуете макет</strong><span>Производство начинается после вашего одобрения.</span></li>
          </ol>
        </section>
      </main>

      <footer>Демонстрационный магазин: товары и цены указаны для примера.</footer>

      {open && (
        <div className="overlay" onClick={() => setOpen(false)}>
          <aside className="drawer" aria-label="Корзина" onClick={(e) => e.stopPropagation()}>
            <div className="row">
              <h2>Корзина</h2>
              <button className="chip" onClick={() => setOpen(false)}>Закрыть</button>
            </div>
            {items.length === 0 ? (
              <p>Корзина пуста.</p>
            ) : (
              <>
                {items.map((p) => (
                  <div className="row line" key={p.id}>
                    <span>{p.title}<br /><small>{money(p.price * cart[p.id])}</small></span>
                    <span className="qty">
                      <button className="chip" aria-label={`Убрать: ${p.title}`} onClick={() => change(p.id, -1)}>−</button>
                      {cart[p.id]}
                      <button className="chip" aria-label={`Добавить: ${p.title}`} onClick={() => change(p.id, 1)}>+</button>
                    </span>
                  </div>
                ))}
                <p className="total">Итого: {money(total)}</p>
                <button className="primary wide" onClick={copyOrder}>Скопировать заказ</button>
                <p role="status">{status}</p>
                <p><small>Онлайн-оформление и оплата пока не подключены.</small></p>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  )
}

export default App
