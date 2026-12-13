import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  id?: string
  name?: string
  value: string
  onValueChange: (value: string) => void
  options: readonly SelectOption[]
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  'data-guia'?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/** Custom accessible listbox select matching shadcn/ui's rounded popover with right-aligned checkmark. */
export const Select = ({
  id,
  name,
  value,
  onValueChange,
  options,
  placeholder = 'Selecciona una opción...',
  required,
  disabled,
  className,
  'data-guia': dataGuia,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: SelectProps) => {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const listboxId = useId()

  const selectedIndex = options.findIndex((opt) => opt.value === value)
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined

  useEffect(() => {
    if (!open) return
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const openMenu = () => {
    if (disabled) return
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }

  const selectOption = (option: SelectOption) => {
    onValueChange(option.value)
    setOpen(false)
    // Emit a bubbling `change` event on the [data-guia] trigger so guided steps detect selection uniformly.
    triggerRef.current?.dispatchEvent(new Event('change', { bubbles: true }))
    triggerRef.current?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return

    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        setOpen(false)
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!open) {
        openMenu()
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length)
      }
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openMenu()
      } else {
        setActiveIndex((prev) => (prev <= 0 ? options.length - 1 : prev - 1))
      }
      return
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) {
        openMenu()
      } else {
        const option = options[activeIndex]
        if (option) selectOption(option)
      }
    }
  }

  return (
    <div ref={containerRef} className={cn('relative w-full', className)} data-slot="select">
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        data-slot="select-trigger"
        data-guia={dataGuia}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-required={required}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-background px-3.5 py-2 text-left text-base shadow-xs transition-[color,box-shadow] outline-none hover:border-slate-400 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
          selectedOption ? 'font-medium text-foreground' : 'text-text-secondary',
        )}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'h-4 w-4 shrink-0 text-text-secondary transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>

      {open ? (
        <ul
          id={listboxId}
          role="listbox"
          data-slot="select-content"
          aria-activedescendant={
            activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
          }
          className="absolute right-0 left-0 z-40 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-border bg-background p-1.5 shadow-xl ring-1 ring-secondary/5"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            const isActive = index === activeIndex
            return (
              <li
                key={option.value}
                id={`${listboxId}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => {
                  // Prevent blur before selection so form focus flows cleanly back to trigger.
                  event.preventDefault()
                  selectOption(option)
                }}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-base transition-colors select-none',
                  isActive ? 'bg-card text-secondary' : 'text-foreground hover:bg-card',
                  isSelected && 'font-semibold text-secondary',
                )}
              >
                <span className="truncate">{option.label}</span>
                {isSelected ? (
                  <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
