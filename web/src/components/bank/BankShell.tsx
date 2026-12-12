import { Link, useRouterState } from '@tanstack/react-router'
import { ShieldCheck } from 'lucide-react'
import type * as React from 'react'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function BridgeLogo() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="8" fill="#0F2D52" />
      <path
        d="M5 24C8.5 15 13 12 18 12C23 12 27.5 15 31 24"
        stroke="#F59E0B"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M5 24H31" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M12 24V15.5M18 24V12.5M24 24V15.5" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  )
}

export function BankShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <div id="banco-zona" className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      <div
        role="note"
        aria-label="Aviso de demostración"
        className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-950"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <strong>Banco Puente</strong> es un banco ficticio para demostración. No ingreses datos bancarios reales.
        </span>
      </div>

      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg py-1 font-bold text-[#0F2D52] no-underline"
          >
            <BridgeLogo />
            <span className="text-xl tracking-tight">Banco Puente</span>
          </Link>

          <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className={cn(
                'rounded-lg px-3 py-2 text-base font-medium hover:bg-accent',
                pathname === '/' ? 'bg-accent font-semibold text-foreground' : 'text-muted-foreground',
              )}
              aria-current={pathname === '/' ? 'page' : undefined}
            >
              Inicio
            </Link>
            <Link
              to="/tarjetas/solicitar"
              className={cn(
                'rounded-lg px-3 py-2 text-base font-medium hover:bg-accent',
                pathname === '/tarjetas/solicitar'
                  ? 'bg-accent font-semibold text-foreground'
                  : 'text-muted-foreground',
              )}
              aria-current={pathname === '/tarjetas/solicitar' ? 'page' : undefined}
            >
              Tarjetas
            </Link>
            <Link
              to="/creditos/solicitar"
              className={cn(
                'rounded-lg px-3 py-2 text-base font-medium hover:bg-accent',
                pathname === '/creditos/solicitar'
                  ? 'bg-accent font-semibold text-foreground'
                  : 'text-muted-foreground',
              )}
              aria-current={pathname === '/creditos/solicitar' ? 'page' : undefined}
            >
              Créditos
            </Link>
            <Link
              to="/certificados"
              className={cn(
                'rounded-lg px-3 py-2 text-base font-medium hover:bg-accent',
                pathname === '/certificados'
                  ? 'bg-accent font-semibold text-foreground'
                  : 'text-muted-foreground',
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

      <main id="contenido-principal" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="mt-12 border-t border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-semibold text-foreground">Banco Puente — Banca accesible (demo ficticia)</p>
          <p>Diseñado bajo pautas WCAG 2.2 AA. Tus datos de prueba nunca salen de tu navegador.</p>
        </div>
      </footer>
    </div>
  )
}
