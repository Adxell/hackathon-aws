import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-all cursor-pointer outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-xs hover:bg-[#4338ca]',
        secondary: 'bg-secondary text-secondary-foreground shadow-xs hover:bg-[#1e293b]',
        accent: 'bg-cyan-accent text-secondary font-semibold shadow-xs hover:bg-[#22d3ee]',
        outline:
          'border border-input bg-background text-secondary shadow-xs hover:bg-card hover:text-secondary',
        ghost: 'text-foreground hover:bg-card',
        destructive: 'bg-destructive text-destructive-foreground shadow-xs hover:bg-[#991b1b]',
      },
      size: {
        default: 'min-h-11 px-4 py-2 text-sm',
        lg: 'min-h-11 px-6 py-2.5 text-base font-semibold',
        sm: 'min-h-11 px-3.5 py-2 text-sm',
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

export const Button = ({ className, variant, size, type = 'button', ...props }: ButtonProps) => {
  return (
    <button
      type={type}
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
