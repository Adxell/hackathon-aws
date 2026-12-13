import type * as React from 'react'
import { cn } from '@/lib/utils'

const MAX_DIGITS = 11

export const parseCurrencyDigits = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  return digits.slice(0, MAX_DIGITS)
}

export const formatCurrencyDisplay = (digits: string): string => {
  if (!digits) return ''
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `$${grouped}`
}

export interface CurrencyInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string
  onValueChange: (digits: string) => void
  currencyCode?: string
}

/** Pill-shaped currency input with live `$` thousands formatting and tabular numerals. */
export const CurrencyInput = ({
  value,
  onValueChange,
  currencyCode = 'COP',
  placeholder = '$0',
  className,
  ...props
}: CurrencyInputProps) => {
  const displayValue = formatCurrencyDisplay(value)

  return (
    <div className="relative w-full" data-slot="currency-input-wrapper">
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        data-slot="currency-input"
        value={displayValue}
        placeholder={placeholder}
        onChange={(event) => onValueChange(parseCurrencyDigits(event.target.value))}
        className={cn(
          'flex h-11 w-full min-w-0 rounded-full border border-input bg-card/70 py-2 pr-14 pl-4 text-base font-medium tabular-nums text-foreground shadow-xs transition-[color,background-color,border-color,box-shadow] outline-none placeholder:font-normal placeholder:text-text-secondary hover:border-slate-400 focus-visible:border-ring focus-visible:bg-background focus-visible:ring-[3px] focus-visible:ring-ring/35 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
      {currencyCode ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs font-semibold tracking-wide text-text-secondary"
        >
          {currencyCode}
        </span>
      ) : null}
    </div>
  )
}
