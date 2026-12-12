import type * as React from 'react'
import { cn } from '@/lib/utils'

// Native <select> preserves keyboard/screen-reader semantics and emits standard `change` events for guided steps.
export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'flex min-h-12 w-full rounded-xl border-2 border-input bg-background px-4 py-3 text-base text-foreground aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}
