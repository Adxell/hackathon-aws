import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-50 min-h-12 px-5 py-3 text-base leading-tight',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-[#0f3f7d] shadow-sm',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-[#0f5434] shadow-sm',
        outline: 'border-2 border-primary bg-card text-primary hover:bg-primary/5',
        ghost: 'text-foreground hover:bg-accent',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-[#991b1b]',
      },
      size: {
        default: 'min-h-12 px-5 py-3 text-base',
        lg: 'min-h-14 px-6 py-3.5 text-lg',
        sm: 'min-h-11 px-4 py-2 text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
