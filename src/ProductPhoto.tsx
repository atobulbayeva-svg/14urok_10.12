import type { Product } from './products.ts'

export function ProductPhoto({ product }: { product: Product }) {
  return <img className={product.fit === 'contain' ? 'photo contain' : 'photo'} src={product.photo} alt={product.title} loading="lazy" />
}
