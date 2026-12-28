import { MessageCircleIcon, MinusIcon, PlusIcon, ShoppingCartIcon, XIcon } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion.tsx'
import { Badge } from '@/components/ui/badge.tsx'
import { Button } from '@/components/ui/button.tsx'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card.tsx'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet.tsx'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.tsx'
import { useEffect, useState } from 'react'
import { Consultant, useConversation } from './Consultant.tsx'
import { StoneMark } from './Logo.tsx'
import { Offers } from './Offers.tsx'
import { OrderForm, ORDER_PHONE, WHATSAPP_URL } from './OrderForm.tsx'
import { ProductPhoto } from './ProductPhoto.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { products, unsplash, type Category, type Product, lineSum, MIN_ORDER, WHOLESALE_FROM, WHOLESALE_PERCENT } from './products.ts'

type Cart = Record<string, number>
type Filter = Category | 'Все'

const filters: Filter[] = ['Все', 'Национальные сувениры', 'Одежда', 'Посуда', 'Канцелярия', 'Аксессуары', 'Гаджеты']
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

const steps = [
  ['Выбираете товары', 'Добавьте нужные позиции и количество в корзину.'],
  ['Присылаете логотип', 'Подбираем способ: печать, вышивка или гравировка.'],
  ['Согласуете макет', 'Производство начинается после вашего одобрения.'],
]
const nav = [['#catalog', 'Каталог'], ['#branding', 'Брендирование'], ['#about', 'О бренде']]

function Stepper({ product, qty, onChange }: { product: Product; qty: number; onChange: (delta: number) => void }) {
  return (
    <div className="inline-flex shrink-0 items-center justify-between gap-1">
      <Button variant="outline" size="icon" aria-label={`Убрать: ${product.title}`} onClick={() => onChange(-1)}><MinusIcon /></Button>
      <span className="w-7 text-center text-sm font-medium">{qty}</span>
      <Button variant="outline" size="icon" aria-label={`Добавить: ${product.title}`} onClick={() => onChange(1)}><PlusIcon /></Button>
    </div>
  )
}

function App() {
  const [filter, setFilter] = useState<Filter>('Все')
  const [cart, setCart] = useState<Cart>(loadCart)
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState(false)
  const [asking, setAsking] = useState(false)
  // разговор живёт здесь, чтобы не пропадать при закрытии окна
  const conversation = useConversation()

  useEffect(() => {
    try {
      localStorage.setItem('cart', JSON.stringify(cart))
    } catch {
      // корзина работает и без сохранения
    }
  }, [cart])

  const addMany = (list: { id: string; quantity: number }[]) => list.forEach((item) => change(item.id, item.quantity))

  const visible = products.filter((p) => filter === 'Все' || p.category === filter)
  const items = products.filter((p) => cart[p.id])
  const count = items.reduce((sum, p) => sum + cart[p.id], 0)
  const total = items.reduce((sum, p) => sum + lineSum(p.price, cart[p.id]), 0)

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
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 md:h-16 md:flex-nowrap md:py-0">
          <a className="flex items-center gap-2" href="#top">
            <StoneMark className="h-8 w-9" />
            <span className="font-semibold tracking-[0.2em]">TAMGA</span>
          </a>
          <nav className="order-3 flex w-full overflow-x-auto md:order-none md:w-auto">
            {nav.map(([href, label]) => (
              <Button key={href} asChild variant="ghost" size="sm"><a href={href}>{label}</a></Button>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant={conversation.started ? 'default' : 'outline'} aria-label={conversation.started ? 'Продолжить диалог с консультантом' : 'Консультант'} onClick={() => setAsking(true)}>
              <MessageCircleIcon />
              {conversation.started ? (
                <span>Продолжить<span className="hidden sm:inline"> диалог</span></span>
              ) : (
                <span className="hidden sm:inline">Консультант</span>
              )}
            </Button>
            <Button variant="outline" onClick={() => setOpen(true)}>
              <ShoppingCartIcon /> Корзина <Badge variant={count ? 'default' : 'secondary'}>{count}</Badge>
            </Button>
          </div>
        </div>
      </header>

      <section id="top" className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center md:py-24">
        <Badge variant="outline">Tamga. Ваш знак остаётся</Badge>
        <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-6xl">Оставьте свой знак</h1>
        <p className="max-w-xl text-lg text-balance text-muted-foreground">Концептуальные подарки и дизайнерская сувенирная продукция для ваших клиентов и партнёров.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild size="lg"><a href="#catalog">Смотреть каталог</a></Button>
          <Button asChild size="lg" variant="outline"><a href="#branding">Как это работает</a></Button>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {['Печать', 'Вышивка', 'Гравировка'].map((perk) => <Badge key={perk} variant="secondary">{perk}</Badge>)}
        </div>
        <div className="mt-6 grid w-full grid-cols-2 gap-4 md:grid-cols-4" aria-hidden="true">
          {heroPhotos.map((id) => (
            <div key={id} className="aspect-square overflow-hidden rounded-xl border bg-muted">
              <img className="size-full object-cover" src={unsplash(id)} alt="" />
            </div>
          ))}
        </div>
      </section>

      <main className="mx-auto flex max-w-6xl flex-col gap-20 px-4 pb-20">
        <section id="catalog">
          <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
            <h2 className="text-3xl font-semibold tracking-tight">Каталог</h2>
            <p className="text-sm text-muted-foreground">Опт: от {WHOLESALE_FROM} штук одного товара скидка {WHOLESALE_PERCENT}%. Минимальный заказ {money(MIN_ORDER)}.</p>
            <TabsList>
              {filters.map((f) => <TabsTrigger key={f} value={f}>{f}</TabsTrigger>)}
            </TabsList>
            <TabsContent value={filter} className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] sm:gap-4">
              {visible.map((p) => (
                <Card key={p.id} className="overflow-hidden pt-0">
                  <div className="relative aspect-square overflow-hidden border-b bg-neutral-100">
                    <ProductPhoto product={p} />
                    <StoneMark className="absolute right-2 bottom-2 w-8 sm:w-10" />
                  </div>
                  <CardHeader className="flex-1 px-3 sm:px-4">
                    <Badge variant="secondary">{p.category}</Badge>
                    <CardTitle className="break-words">{p.title}</CardTitle>
                    <CardDescription>{p.description}</CardDescription>
                  </CardHeader>
                  <CardFooter className="flex-col items-stretch gap-2 px-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                    <strong className="text-lg font-semibold">{money(p.price)}</strong>
                    {cart[p.id] ? (
                      <Stepper product={p} qty={cart[p.id]} onChange={(d) => change(p.id, d)} />
                    ) : (
                      <Button onClick={() => change(p.id, 1)}>В корзину</Button>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </TabsContent>
          </Tabs>
        </section>

        <section id="branding">
          <h2 className="mb-6 text-3xl font-semibold tracking-tight">Три шага до вашего мерча</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {steps.map(([title, text], i) => (
              <li key={title}>
                <Card className="h-full">
                  <CardHeader>
                    <Badge variant="outline">Шаг {i + 1}</Badge>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>{text}</CardDescription>
                  </CardHeader>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        <section id="about">
          <Card className="grid items-center gap-8 p-6 md:grid-cols-[0.8fr_1.2fr] md:p-12">
            <StoneMark className="w-full max-w-48 justify-self-center md:max-w-72" />
            <CardContent className="flex flex-col gap-4 px-0">
              <h2 className="text-3xl font-semibold tracking-tight">Знак, который остаётся</h2>
              <p className="text-muted-foreground">Задолго до логотипов у народов степи была тамга — знак рода. Её ставили на скот, оружие, утварь и камни. По ней без слов понимали, кто перед тобой и чьё это.</p>
              <p className="text-muted-foreground">Времена изменились, а смысл остался. Сегодня род заменила команда, а тамгу — логотип. Мы наносим ваш знак на худи, кружки и блокноты, чтобы вещь говорила о вас, даже когда вас нет рядом.</p>
              <p className="text-lg font-semibold">У каждой компании есть свой знак.</p>
            </CardContent>
          </Card>
        </section>
      </main>

      <footer className="border-t py-8 text-sm text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-col gap-2 md:flex-row md:justify-between">
            <strong className="tracking-[0.2em]">TAMGA</strong>
            <a className="hover:underline" href={WHATSAPP_URL} target="_blank" rel="noreferrer">WhatsApp: {ORDER_PHONE}</a>
            <span>Демонстрационный магазин: товары и цены указаны для примера.</span>
          </div>
          <Accordion type="single" collapsible>
            <AccordionItem value="credits">
              <AccordionTrigger>Источники фото</AccordionTrigger>
              <AccordionContent>
                <p className="mb-2">Фото иллюстративные: Unsplash и Wikimedia Commons, кадрированы.</p>
                <ul className="list-disc pl-5 [&_a]:underline">
                  {products.filter((p) => p.credit).map((p) => (
                    <li key={p.id}>
                      <a href={p.credit!.source} target="_blank" rel="noreferrer">{p.title}</a> — {p.credit!.author},{' '}
                      <a href={p.credit!.licenseUrl} target="_blank" rel="noreferrer">{p.credit!.license}</a>
                    </li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </footer>

      <Sheet open={asking} onOpenChange={setAsking}>
        <SheetContent closeLabel="Закрыть консультанта">
          <SheetTitle className="text-xl font-semibold">Консультант</SheetTitle>
          <Consultant conversation={conversation} onAdd={addMany} />
        </SheetContent>
      </Sheet>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetTitle className="text-xl font-semibold">Корзина</SheetTitle>
          {items.length === 0 ? (
            <div className="m-auto flex flex-col items-center gap-4 text-center">
              <p role="status" className="text-muted-foreground">{sent ? 'Спасибо! Заказ отправлен, мы свяжемся с вами.' : 'Здесь пока пусто'}</p>
              <Button onClick={() => setOpen(false)}>Перейти к товарам</Button>
              {!sent && <Offers cart={cart} onAdd={addMany} />}
            </div>
          ) : (
            <>
              <div className="divide-y">
                {items.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 py-3">
                    <div className="size-16 shrink-0 overflow-hidden rounded-md border bg-neutral-100"><ProductPhoto product={p} /></div>
                    <div className="min-w-0 flex-1 text-sm">
                      <p>{p.title}</p>
                      <p className="font-semibold">{money(lineSum(p.price, cart[p.id]))}</p>
                      {cart[p.id] >= WHOLESALE_FROM && <p className="text-xs text-muted-foreground">опт −{WHOLESALE_PERCENT}%</p>}
                    </div>
                    <Stepper product={p} qty={cart[p.id]} onChange={(d) => change(p.id, d)} />
                    <Button variant="ghost" size="icon" className="-mr-2 size-8 text-muted-foreground" aria-label={`Удалить из корзины: ${p.title}`} onClick={() => change(p.id, -cart[p.id])}><XIcon /></Button>
                  </div>
                ))}
              </div>
              <Offers cart={cart} onAdd={addMany} />
              <div className="flex justify-between border-t pt-4 text-lg font-semibold">
                <span>Итого</span><span>{money(total)}</span>
              </div>
              <OrderForm
                items={cart}
                onSent={() => {
                  setCart({})
                  setSent(true)
                }}
                lines={items.map((p) => `${p.title} × ${cart[p.id]} = ${money(lineSum(p.price, cart[p.id]))}`)}
                total={money(total)}
                missing={total < MIN_ORDER ? `Минимальный заказ ${money(MIN_ORDER)}. Добавьте ещё на ${money(MIN_ORDER - total)}.` : ''}
              />
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

export default App
