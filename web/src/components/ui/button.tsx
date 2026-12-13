import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  // One button pair (pill): no shadow; steps up on hover and presses on click, motion-safe only.
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-base font-medium whitespace-nowrap transition cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98]',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-[#1823b8]',
        // The pill look's secondary is tonal: the ink at 8% on the ground.
        secondary: 'bg-foreground/8 text-foreground hover:bg-foreground/14',
        accent: 'bg-primary text-primary-foreground hover:bg-[#1823b8]',
        outline: 'bg-foreground/8 text-foreground hover:bg-foreground/14',
        ghost: 'text-foreground hover:bg-foreground/8',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-[#991b1b]',
      },
      size: {
        default: 'min-h-11 px-6 py-2',
        lg: 'min-h-12 px-6 py-2.5',
        sm: 'min-h-11 px-4 py-2',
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
