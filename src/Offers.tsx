import { PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
import { lineSum, products } from './products.ts'
import { ProductPhoto } from './ProductPhoto.tsx'

// Предложения в корзине: обычные правила, без ИИ. Цены и оптовая скидка берутся из каталога
const clothing = ['tshirt', 'sweatshirt', 'hoodie']
const companions = [
  { id: 'bag', why: 'В шоппере удобно вручать подарок' },
  { id: 'cap', why: 'Дополнит образ команды' },
]
const kitExtras = ['mug', 'notebook', 'bag']
const kits = [
  { label: 'С футболкой', ids: ['tshirt', ...kitExtras] },
  { label: 'С худи', ids: ['hoodie', ...kitExtras] },
]

const money = (value: number) => `${value.toLocaleString('ru-RU')} ₸`
const byId = (id: string) => products.find((p) => p.id === id)!

type Item = { id: string; quantity: number }
type Props = { cart: Record<string, number>; onAdd: (items: Item[]) => void }

export function Offers({ cart, onAdd }: Props) {
  // столько одежды выбрано, столько и дополнений предлагаем
  const people = clothing.reduce((sum, id) => sum + (cart[id] ?? 0), 0)
  const missing = (id: string) => Math.max(0, people - (cart[id] ?? 0))

  if (people === 0) {
    return (
      <section aria-label="Готовый комплект" className="flex flex-col gap-2 rounded-xl border p-4">
        <h3 className="font-semibold">Комплект «Для новой команды»</h3>
        <p className="text-sm text-muted-foreground">Одежда, кружка, блокнот и шоппер на одного человека.</p>
        {kits.map((kit) => (
          <Button key={kit.label} variant="outline" className="justify-between" onClick={() => onAdd(kit.ids.map((id) => ({ id, quantity: 1 })))}>
            <span>{kit.label}</span>
            <span>{money(kit.ids.reduce((sum, id) => sum + byId(id).price, 0))}</span>
          </Button>
        ))}
      </section>
    )
  }

  const suggested = companions.filter(({ id }) => missing(id) > 0)
  const rest = kitExtras.filter((id) => missing(id) > 0).map((id) => ({ id, quantity: missing(id) }))
  if (suggested.length === 0 && rest.length === 0) return null

  return (
    <section aria-label="С этим берут" className="flex flex-col gap-3 rounded-xl border p-4">
      <h3 className="font-semibold">С этим берут</h3>
      {suggested.map(({ id, why }) => {
        const product = byId(id)
        return (
          <div key={id} className="flex items-center gap-3">
            <div className="size-12 shrink-0 overflow-hidden rounded-md border bg-neutral-100"><ProductPhoto product={product} /></div>
            <div className="min-w-0 flex-1 text-sm">
              <p>{product.title} · {money(product.price)}</p>
              <p className="text-xs text-muted-foreground">{why}</p>
            </div>
            <Button variant="outline" size="sm" aria-label={`Добавить: ${product.title}, ${missing(id)} шт.`} onClick={() => onAdd([{ id, quantity: missing(id) }])}>
              <PlusIcon /> {missing(id)} шт.
            </Button>
          </div>
        )
      })}
      {rest.length > 0 && (
        <div className="flex flex-col gap-2 border-t pt-3">
          <p className="text-sm text-muted-foreground">
            Комплект «Для новой команды»: добавим {rest.map((item) => `${byId(item.id).title.toLowerCase()} × ${item.quantity}`).join(', ')}.
          </p>
          <Button variant="outline" className="h-auto min-h-9 whitespace-normal" onClick={() => onAdd(rest)}>
            Собрать комплект · +{money(rest.reduce((sum, { id, quantity }) => {
              const { price } = byId(id)
              return sum + lineSum(price, (cart[id] ?? 0) + quantity) - lineSum(price, cart[id] ?? 0)
            }, 0))}
          </Button>
        </div>
      )}
    </section>
  )
}
