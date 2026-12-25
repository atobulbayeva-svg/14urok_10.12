import { cn } from '@/lib/utils.ts'
import type { Product } from './products.ts'

export function ProductPhoto({ product }: { product: Product }) {
  return (
    <img
      className={cn('block size-full object-cover', product.fit === 'contain' && 'object-contain p-[6%] mix-blend-multiply')}
      src={product.photo}
      alt={product.title}
      loading="lazy"
    />
  )
}
