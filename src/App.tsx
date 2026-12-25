import { useEffect, useState } from 'react'
import { StoneMark } from './Logo.tsx'
import { OrderForm, ORDER_PHONE, WHATSAPP_URL } from './OrderForm.tsx'
import { ProductPhoto } from './ProductPhoto.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { products, unsplash, type Category, type Product } from './products.ts'

type Cart = Record<string, number>
type Filter = Category | 'Все'

const filters: Filter[] = ['Все', 'Национальные сувениры', 'Одежда', 'Посуда', 'Канцелярия', 'Аксессуары']
const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`
const heroPhotos = ['1649931297407-b284db917e47', '1581655353564-df123a1eb820', '1601142189538-ff180a78aef6', '1650959858546-d09833d5317b']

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

function Stepper({ product, qty, onChange }: { product: Product; qty: number; onChange: (delta: number) => void }) {
  return (
    <div className="stepper">
      <button aria-label={`Убрать: ${product.title}`} onClick={() => onChange(-1)}>−</button>
      <span>{qty}</span>
      <button aria-label={`Добавить: ${product.title}`} onClick={() => onChange(1)}>+</button>
    </div>
  )
}

function App() {
  const [filter, setFilter] = useState<Filter>('Все')
  const [cart, setCart] = useState<Cart>(loadCart)
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem('cart', JSON.stringify(cart))
    } catch {
      // корзина работает и без сохранения
    }
  }, [cart])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  const visible = products.filter((p) => filter === 'Все' || p.category === filter)
  const items = products.filter((p) => cart[p.id])
  const count = items.reduce((sum, p) => sum + cart[p.id], 0)
  const total = items.reduce((sum, p) => sum + cart[p.id] * p.price, 0)

  function change(id: string, delta: number) {
    setSent(false)
    setCart((current) => {
      const next = { ...current, [id]: (current[id] ?? 0) + delta }
      if (next[id] <= 0) delete next[id]
      return next
    })
  }


  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <a className="logo" href="#top"><StoneMark className="logo-mark" /><span className="logo-word">TAMGA</span></a>
          <nav>
            <a href="#catalog">Каталог</a>
            <a href="#branding">Брендирование</a>
            <a href="#about">О бренде</a>
          </nav>
          <div className="header-actions">
          <ThemeToggle />
          <button className="btn dark" onClick={() => setOpen(true)}>
            Корзина <span className="badge">{count}</span>
          </button>
          </div>
        </div>
      </header>

      <section className="hero container" id="top">
        <div>
          <span className="eyebrow">Tamga. Ваш знак остаётся</span>
          <h1>Сувениры, которые <em>несут ваш знак</em></h1>
          <p>Одежда, посуда, канцелярия и подарки для команды, клиентов и мероприятий — с вашим логотипом.</p>
          <div className="actions">
            <a className="btn primary large" href="#catalog">Смотреть каталог</a>
            <a className="btn ghost large" href="#branding">Как это работает</a>
          </div>
          <ul className="perks">
            <li>Печать</li>
            <li>Вышивка</li>
            <li>Гравировка</li>
          </ul>
        </div>
        <div className="collage" aria-hidden="true">
          {heroPhotos.map((id) => (
            <div className="tile" key={id}>
              <img src={unsplash(id)} alt="" />
            </div>
          ))}
        </div>
      </section>

      <main className="container">
        <section id="catalog">
          <div className="section-head">
            <h2>Каталог</h2>
            <div className="filters">
              {filters.map((f) => (
                <button key={f} className={f === filter ? 'chip active' : 'chip'} aria-pressed={f === filter} onClick={() => setFilter(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="grid">
            {visible.map((p) => (
              <article className="card" key={p.id}>
                <div className="picture">
                  <span className="tag">{p.category}</span>
                  <ProductPhoto product={p} />
                  <StoneMark className="stamp" />
                </div>
                <div className="card-body">
                  <h3>{p.title}</h3>
                  <p>{p.description}</p>
                  <div className="row">
                    <strong className="price">{money(p.price)}</strong>
                    {cart[p.id] ? (
                      <Stepper product={p} qty={cart[p.id]} onChange={(d) => change(p.id, d)} />
                    ) : (
                      <button className="btn primary" onClick={() => change(p.id, 1)}>В корзину</button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="branding" className="branding">
          <h2>Три шага до вашего мерча</h2>
          <ol className="steps">
            <li><strong>Выбираете товары</strong><span>Добавьте нужные позиции и количество в корзину.</span></li>
            <li><strong>Присылаете логотип</strong><span>Подбираем способ: печать, вышивка или гравировка.</span></li>
            <li><strong>Согласуете макет</strong><span>Производство начинается после вашего одобрения.</span></li>
          </ol>
        </section>
        <section id="about" className="about">
          <StoneMark className="about-mark" />
          <div>
            <h2>Знак, который остаётся</h2>
            <p>Задолго до логотипов у народов степи была тамга — знак рода. Её ставили на скот, оружие, утварь и камни. По ней без слов понимали, кто перед тобой и чьё это.</p>
            <p>Времена изменились, а смысл остался. Сегодня род заменила команда, а тамгу — логотип. Мы наносим ваш знак на худи, кружки и блокноты, чтобы вещь говорила о вас, даже когда вас нет рядом.</p>
            <p className="slogan">У каждой компании есть свой знак.</p>
          </div>
        </section>
      </main>

      <footer>
        <div className="container">
          <strong className="logo-word">TAMGA</strong>
          <a href={WHATSAPP_URL} target="_blank" rel="noreferrer">WhatsApp: {ORDER_PHONE}</a>
          <span>Демонстрационный магазин: товары и цены указаны для примера.</span>
          <details className="credits">
            <summary>Источники фото</summary>
            <p>Фото иллюстративные: Unsplash и Wikimedia Commons, кадрированы и тонированы.</p>
            <ul>
              {products.filter((p) => p.credit).map((p) => (
                <li key={p.id}>
                  <a href={p.credit!.source} target="_blank" rel="noreferrer">{p.title}</a> — {p.credit!.author},{' '}
                  <a href={p.credit!.licenseUrl} target="_blank" rel="noreferrer">{p.credit!.license}</a>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </footer>

      {open && (
        <div className="overlay" onClick={() => setOpen(false)}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Корзина" onClick={(e) => e.stopPropagation()}>
            <div className="row">
              <h2>Корзина</h2>
              <button className="close" aria-label="Закрыть корзину" autoFocus onClick={() => setOpen(false)}>×</button>
            </div>
            {items.length === 0 ? (
              <div className="empty">
                <p role="status">{sent ? 'Спасибо! Заказ отправлен, мы свяжемся с вами.' : 'Здесь пока пусто'}</p>
                <button className="btn primary" onClick={() => setOpen(false)}>Перейти к товарам</button>
              </div>
            ) : (
              <>
                <div className="lines">
                  {items.map((p) => (
                    <div className="line" key={p.id}>
                      <div className="thumb"><ProductPhoto product={p} /></div>
                      <div className="line-info">
                        <span>{p.title}</span>
                        <strong>{money(p.price * cart[p.id])}</strong>
                      </div>
                      <Stepper product={p} qty={cart[p.id]} onChange={(d) => change(p.id, d)} />
                    </div>
                  ))}
                </div>
                <div className="summary">
                  <div className="row total"><span>Итого</span><strong>{money(total)}</strong></div>
                  <OrderForm
                    items={cart}
                    onSent={() => {
                      setCart({})
                      setSent(true)
                    }}
                    lines={items.map((p) => `${p.title} × ${cart[p.id]} = ${money(p.price * cart[p.id])}`)}
                    total={money(total)}
                  />
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  )
}

export default App
