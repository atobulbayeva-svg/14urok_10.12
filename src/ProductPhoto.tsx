import { cn } from '@/lib/utils.ts'
import { photoUrl, usePublished } from './photos.ts'
import type { Product } from './products.ts'

export function ProductPhoto({ product }: { product: Product }) {
  const version = usePublished()[product.id]
  return (
    <img
      className={cn('block size-full object-cover', !version && product.fit === 'contain' && 'object-contain p-[6%] mix-blend-multiply')}
      src={version ? photoUrl(version) : product.photo}
      alt={product.title}
      loading="lazy"
    />
  )
}
