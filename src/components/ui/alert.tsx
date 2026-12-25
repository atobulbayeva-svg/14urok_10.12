import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils.ts'

export function Alert({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="alert" role="alert" className={cn('grid w-full gap-2 rounded-lg border border-destructive/40 px-4 py-3 text-sm text-destructive', className)} {...props} />
}
