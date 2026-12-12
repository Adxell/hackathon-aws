import type * as React from 'react'
import { cn } from '@/lib/utils'

export function Field({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="field" className={cn('grid gap-2', className)} {...props} />
}

export function FieldDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      data-slot="field-description"
      className={cn('text-sm leading-normal text-text-secondary', className)}
      {...props}
    />
  )
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" data-slot="field-error" className="text-sm font-medium text-destructive">
      {message}
    </p>
  )
}
