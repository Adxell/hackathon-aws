import { Link, useRouterState } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'
import type * as React from 'react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function BridgeMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 38 38"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="38" height="38" rx="10" fill="#0F172A" />
      <path
        d="M6 25C9.5 16 14 13 19 13C24 13 28.5 16 32 25"
        stroke="#06B6D4"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M6 25H32" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M13 25V16.5M19 25V13.5M25 25V16.5" stroke="#4F46E5" strokeWidth="2.5" />
    </svg>
  )
}

const NAV_ITEMS = [
  { to: '/', label: 'Inicio' },
  { to: '/tarjetas/solicitar', label: 'Tarjetas' },
  { to: '/creditos/solicitar', label: 'Créditos' },
  { to: '/certificados', label: 'Certificados' },
] as const

export function BankShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isHome = pathname === '/'

  return (
    <div id="banco-zona" className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      <div
        role="note"
        aria-label="Aviso de demostración"
        className="bg-secondary px-4 py-1.5 text-center text-xs font-medium text-slate-200 sm:text-sm"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
          <span>
            <strong className="text-white">Banco Puente</strong> es un banco digital ficticio para
            demostración. No ingreses datos bancarios reales.
          </span>
        </span>
      </div>

      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/90 backdrop-blur-md">
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-4 px-4 py-3 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'rounded-full px-3.5 py-2 text-base font-medium transition-colors hover:bg-card hover:text-secondary',
                    active ? 'bg-card font-semibold text-primary' : 'text-text-secondary',
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <Link
            to="/"
            aria-label="Banco Puente — Inicio"
            className="inline-flex items-center gap-2.5 rounded-full py-1 text-2xl font-extrabold tracking-tight text-secondary no-underline lg:justify-center"
          >
            <BridgeMark />
            <span>puente</span>
          </Link>

          <div className="flex items-center justify-end gap-2">
            <Link
              to="/registro"
              data-guia="inicio-abrir-cuenta"
              className={buttonVariants({
                variant: 'secondary',
                size: 'sm',
                className: 'rounded-full px-4 sm:px-5',
              })}
            >
              Abrir cuenta
            </Link>
            <Link
              to="/login"
              data-guia="inicio-ingresar"
              className={buttonVariants({
                variant: 'default',
                size: 'sm',
                className: 'rounded-full px-4 sm:px-5',
              })}
            >
              Ingresar
            </Link>
          </div>
        </div>

        <nav
          aria-label="Navegación rápida móvil"
          className="flex items-center justify-center gap-1 overflow-x-auto border-t border-border/50 px-4 py-2 lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1.5 text-sm font-medium',
                  active ? 'bg-card font-semibold text-primary' : 'text-text-secondary',
                )}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>
      </header>

      <main
        id="contenido-principal"
        tabIndex={-1}
        className={
          isHome ? 'w-full flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6'
        }
      >
        {children}
      </main>

      <footer className="mt-16 border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-semibold text-secondary">
            Banco Puente — Neobanco accesible (demo ficticia)
          </p>
          <p>Diseñado bajo pautas WCAG 2.2 AA. Tus datos de prueba nunca salen de tu navegador.</p>
        </div>
      </footer>
    </div>
  )
}
