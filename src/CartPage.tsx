import { Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { Card } from '@/components/ui/card.tsx'
import { Offers } from './Offers.tsx'
import { OrderForm } from './OrderForm.tsx'
import { ProductPhoto } from './ProductPhoto.tsx'
import { Stepper } from './Stepper.tsx'
import { lineSum, MIN_ORDER, products, WHOLESALE_FROM, WHOLESALE_PERCENT } from './products.ts'

type Props = {
  cart: Record<string, number>
  sent: boolean
  onChange: (id: string, delta: number) => void
  onAdd: (items: { id: string; quantity: number }[]) => void
  onClear: () => void
  onSent: () => void
  onCatalog: () => void
}

const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`
const plural = new Intl.PluralRules('ru-RU')
const goods = (count: number) => `${count} ${{ one: 'товар', few: 'товара' }[plural.select(count) as 'one' | 'few'] ?? 'товаров'}`

export function CartPage({ cart, sent, onChange, onAdd, onClear, onSent, onCatalog }: Props) {
  const [checkout, setCheckout] = useState(false)
  const items = products.filter((p) => cart[p.id])
  const count = items.reduce((sum, p) => sum + cart[p.id], 0)
  const subtotal = items.reduce((sum, p) => sum + p.price * cart[p.id], 0)
  const total = items.reduce((sum, p) => sum + lineSum(p.price, cart[p.id]), 0)
  const left = Math.max(0, MIN_ORDER - total)
  const missing = left ? `Минимальный заказ ${money(MIN_ORDER)}. Добавьте ещё на ${money(left)}.` : ''

  return (
    <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-8 md:py-12">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
          Корзина <span className="text-muted-foreground">{count}</span>
        </h1>
        {items.length > 0 && <Button variant="outline" size="sm" onClick={onClear}>Очистить</Button>}
      </div>

      {items.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-10 text-center">
          <p role="status" className="text-muted-foreground">{sent ? 'Спасибо! Заказ отправлен, мы свяжемся с вами.' : 'Здесь пока пусто'}</p>
          <Button onClick={onCatalog}>Перейти к товарам</Button>
          {!sent && <Offers cart={cart} onAdd={onAdd} />}
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex flex-col gap-4">
            {items.map((p) => (
              <Card key={p.id} className="flex-row flex-wrap items-center gap-4 p-4">
                <div className="size-20 shrink-0 overflow-hidden rounded-md border bg-neutral-100"><ProductPhoto product={p} /></div>
                <div className="min-w-32 flex-1">
                  <p className="font-medium">{p.title}</p>
                  <p className="text-sm text-muted-foreground">{money(p.price)} / шт.</p>
                  {cart[p.id] >= WHOLESALE_FROM && <p className="text-xs text-muted-foreground">опт −{WHOLESALE_PERCENT}%</p>}
                </div>
                <div className="ml-auto flex items-center gap-3">
                  <Stepper product={p} qty={cart[p.id]} onChange={(d) => onChange(p.id, d)} />
                  <strong className="min-w-20 text-right font-semibold">{money(lineSum(p.price, cart[p.id]))}</strong>
                  <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={`Удалить из корзины: ${p.title}`} onClick={() => onChange(p.id, -cart[p.id])}><Trash2Icon /></Button>
                </div>
              </Card>
            ))}
            <Offers cart={cart} onAdd={onAdd} />
          </div>

          <Card className="gap-4 p-5">
            <h2 className="text-lg font-semibold">Ваш заказ</h2>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{goods(count)}</dt><dd>{money(subtotal)}</dd></div>
              {subtotal > total && (
                <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Оптовая скидка</dt><dd>−{money(subtotal - total)}</dd></div>
              )}
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Доставка</dt><dd>уточнит менеджер</dd></div>
            </dl>
            <div className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm">
              <p role="status">{left ? <>До минимального заказа: <strong>{money(left)}</strong></> : 'Минимальный заказ набран'}</p>
              <div className="h-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Минимальный заказ" aria-valuemin={0} aria-valuemax={MIN_ORDER} aria-valuenow={Math.min(total, MIN_ORDER)}>
                <div className="h-full bg-primary transition-all" style={{ width: `${Math.min(100, (total / MIN_ORDER) * 100)}%` }} />
              </div>
            </div>
            <div className="flex justify-between text-lg font-semibold">
              <span>Итого</span><span>{money(total)}</span>
            </div>
            {checkout ? (
              <div className="border-t pt-4">
                <OrderForm
                  items={cart}
                  onSent={onSent}
                  lines={items.map((p) => `${p.title} × ${cart[p.id]} = ${money(lineSum(p.price, cart[p.id]))}`)}
                  total={money(total)}
                  missing={missing}
                />
              </div>
            ) : (
              <Button size="lg" className="w-full" disabled={!!left} onClick={() => setCheckout(true)}>Оформить заказ</Button>
            )}
            <p className="text-center text-xs text-muted-foreground">Демонстрационный магазин. Оплата при получении.</p>
          </Card>
        </div>
      )}
    </main>
  )
}
