import { Link, useRouterState } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'
import type * as React from 'react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function BridgeLogo() {
  return (
    <svg
      width="38"
      height="38"
      viewBox="0 0 38 38"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="38" height="38" rx="10" fill="#0F172A" />
      <path
        d="M6 25C9.5 16 14 13 19 13C24 13 28.5 16 32 25"
        stroke="#06B6D4"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M6 25H32" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M13 25V16.5M19 25V13.5M25 25V16.5" stroke="#4F46E5" strokeWidth="2.5" />
    </svg>
  )
}

export function BankShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <div id="banco-zona" className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      <div
        role="note"
        aria-label="Aviso de demostración"
        className="border-b border-cyan-accent/40 bg-secondary px-4 py-2 text-center text-sm font-medium text-white"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
          <strong>Banco Puente</strong> es un banco digital ficticio para demostración. No ingreses datos bancarios reales.
        </span>
      </div>

      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl py-1 font-bold text-secondary no-underline"
          >
            <BridgeLogo />
            <span className="text-xl tracking-tight">Banco Puente</span>
          </Link>

          <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
            <Link
              to="/"
              className={cn(
                'rounded-xl px-3.5 py-2 text-base font-medium hover:bg-card',
                pathname === '/' ? 'bg-card font-semibold text-primary' : 'text-text-secondary',
              )}
              aria-current={pathname === '/' ? 'page' : undefined}
            >
              Inicio
            </Link>
            <Link
              to="/tarjetas/solicitar"
              className={cn(
                'rounded-xl px-3.5 py-2 text-base font-medium hover:bg-card',
                pathname === '/tarjetas/solicitar'
                  ? 'bg-card font-semibold text-primary'
                  : 'text-text-secondary',
              )}
              aria-current={pathname === '/tarjetas/solicitar' ? 'page' : undefined}
            >
              Tarjetas
            </Link>
            <Link
              to="/creditos/solicitar"
              className={cn(
                'rounded-xl px-3.5 py-2 text-base font-medium hover:bg-card',
                pathname === '/creditos/solicitar'
                  ? 'bg-card font-semibold text-primary'
                  : 'text-text-secondary',
              )}
              aria-current={pathname === '/creditos/solicitar' ? 'page' : undefined}
            >
              Créditos
            </Link>
            <Link
              to="/certificados"
              className={cn(
                'rounded-xl px-3.5 py-2 text-base font-medium hover:bg-card',
                pathname === '/certificados'
                  ? 'bg-card font-semibold text-primary'
                  : 'text-text-secondary',
              )}
              aria-current={pathname === '/certificados' ? 'page' : undefined}
            >
              Certificados
            </Link>

            <div className="flex items-center gap-2 pl-1">
              <Link
                to="/registro"
                data-guia="inicio-abrir-cuenta"
                className={buttonVariants({ variant: 'secondary', size: 'default' })}
              >
                Abrir cuenta
              </Link>
              <Link
                to="/login"
                data-guia="inicio-ingresar"
                className={buttonVariants({ variant: 'default', size: 'default' })}
              >
                Ingresar
              </Link>
            </div>
          </nav>
        </div>
      </header>

      <main id="contenido-principal" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="mt-14 border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-semibold text-foreground">Banco Puente — Neobanco accesible (demo ficticia)</p>
          <p>Diseñado bajo pautas WCAG 2.2 AA. Tus datos de prueba nunca salen de tu navegador.</p>
        </div>
      </footer>
    </div>
  )
}
