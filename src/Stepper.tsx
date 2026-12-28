import { MinusIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button.tsx'
import type { Product } from './products.ts'

export function Stepper({ product, qty, onChange }: { product: Product; qty: number; onChange: (delta: number) => void }) {
  return (
    <div className="inline-flex shrink-0 items-center justify-between gap-1">
      <Button variant="outline" size="icon" aria-label={`Убрать: ${product.title}`} onClick={() => onChange(-1)}><MinusIcon /></Button>
      <span className="w-7 text-center text-sm font-medium">{qty}</span>
      <Button variant="outline" size="icon" aria-label={`Добавить: ${product.title}`} onClick={() => onChange(1)}><PlusIcon /></Button>
    </div>
  )
}
