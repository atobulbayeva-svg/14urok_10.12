import Box from '@mui/material/Box'
import type { Product } from './products.ts'

// единая тёплая тонировка фото под палитру камня
export const photoSx = { display: 'block', width: '100%', height: '100%', objectFit: 'cover', filter: 'sepia(0.18) saturate(0.85) contrast(1.02)' } as const

export function ProductPhoto({ product }: { product: Product }) {
  const contain = product.fit === 'contain'
  return (
    <Box
      component="img"
      className="photo"
      src={product.photo}
      alt={product.title}
      loading="lazy"
      sx={[photoSx, contain && { objectFit: 'contain', p: '6%', mixBlendMode: 'multiply' }]}
    />
  )
}
