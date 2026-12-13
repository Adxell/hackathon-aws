import { Link, useRouterState } from '@tanstack/react-router'
import { Menu, ShieldCheck, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type * as React from 'react'
import { AssistantPanel } from '@/components/assistant/AssistantPanel'
import { MiCuentaMenu } from '@/components/bank/MiCuentaMenu'
import { buttonVariants } from '@/components/ui/button'
import { cargarSesionSiHaceFalta, useSesion } from '@/lib/sesion'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/', label: 'Inicio' },
  { to: '/tarjetas/solicitar', label: 'Tarjetas' },
  { to: '/creditos/solicitar', label: 'Créditos' },
  { to: '/certificados', label: 'Certificados' },
] as const

/** The dealt mark (tasteskill "ring") beside the name; one shape, drawn in the accent. */
export const Marca = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-[22px] w-[22px] shrink-0 fill-primary', className)}>
    <path fillRule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 5.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z" />
  </svg>
)

export const BankShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const esInicio = pathname === '/'
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [menuAbierto, setMenuAbierto] = useState(false)
  const usuario = useSesion()

  useEffect(cargarSesionSiHaceFalta, [])
  useEffect(() => setMenuAbierto(false), [pathname])

  // Live voice shows only a floating aura, so the page reserves space only for the demo side panel.
  const reservePanelSpace = assistantOpen && !(import.meta.env.VITE_TOKEN_URL ?? '').trim()

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <div
        id="banco-zona"
        className={cn(
          'flex min-h-screen flex-col transition-[margin,padding] duration-200',
          reservePanelSpace && 'pb-[44svh] lg:mr-[clamp(360px,34vw,460px)] lg:pb-0',
        )}
      >
        <a
          href="#contenido-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-5 focus:py-2.5 focus:text-base focus:font-medium focus:text-primary-foreground"
        >
          Saltar al contenido principal
        </a>

        {/* One fixed, opaque bar with a hairline at every scroll depth: no blur, no colour flip. */}
        <header
          className={cn(
            'nav fixed top-0 right-0 left-0 z-30 border-b border-border bg-background',
            reservePanelSpace && 'lg:right-[clamp(360px,34vw,460px)]',
          )}
        >
          <div className="wrap grid h-[72px] grid-cols-[auto_1fr] items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
            <Link to="/" aria-label="Banco Puente, inicio" className="inline-flex min-h-11 items-center gap-2 text-xl font-medium tracking-[-0.02em]">
              <Marca />
              <span className="hidden min-[400px]:inline">Puente</span>
            </Link>

            <nav aria-label="Navegación principal" className="hidden items-center gap-7 lg:flex">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.to
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative inline-flex min-h-11 items-center text-base font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground',
                      // The current page: a 2px bar under the word.
                      active && 'text-foreground after:absolute after:inset-x-0 after:bottom-1.5 after:h-0.5 after:bg-primary',
                    )}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>

            <div className="flex items-center justify-end gap-1.5 sm:gap-3">
              {usuario ? (
                <MiCuentaMenu usuario={usuario} />
              ) : (
                <>
                  <Link
                    to="/login"
                    data-guia="inicio-ingresar"
                    className="inline-flex min-h-11 items-center px-1 text-base font-medium whitespace-nowrap underline-offset-4 hover:underline min-[400px]:px-2"
                  >
                    Ingresar
                  </Link>
                  <Link
                    to="/registro"
                    data-guia="inicio-abrir-cuenta"
                    className={cn(buttonVariants({ size: 'sm' }), 'px-3 min-[400px]:px-4')}
                  >
                    Abrir mi cuenta
                  </Link>
                </>
              )}
              <button
                type="button"
                className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'w-11 px-0 lg:hidden')}
                aria-expanded={menuAbierto}
                aria-controls="menu-movil"
                aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
                onClick={() => setMenuAbierto((v) => !v)}
              >
                {menuAbierto ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Under 1024 the words open as a full-screen sheet of 56px rows; any tap closes it. */}
          {menuAbierto ? (
            <nav
              id="menu-movil"
              aria-label="Navegación principal"
              className="fixed inset-x-0 top-[72px] bottom-0 overflow-y-auto border-t border-border bg-background lg:hidden"
              onClick={() => setMenuAbierto(false)}
            >
              <ul className="wrap">
                {NAV_ITEMS.map((item) => (
                  <li key={item.to} className="border-b border-border">
                    <Link
                      to={item.to}
                      aria-current={pathname === item.to ? 'page' : undefined}
                      className="flex min-h-14 items-center text-lg font-medium aria-[current=page]:text-primary"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </header>

        <main
          id="contenido-principal"
          tabIndex={-1}
          className={esInicio ? 'w-full flex-1' : 'wrap flex-1 pt-[104px] pb-16'}
        >
          {!esInicio ? (
            <p role="note" aria-label="Aviso de demostración" className="mb-8 flex items-center gap-2 text-base text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <strong className="font-medium text-foreground">Banco Puente</strong> es un banco digital ficticio para
                demostración. No ingreses datos bancarios reales.
              </span>
            </p>
          ) : null}
          {children}
        </main>

        {/* tasteskill close-word on footer-statement: the h2 and the button, the name set across the wrap, then the directory. */}
        {/* One screen tall on the home page, where every section is; compact under a form. On the inverse ground the
            focus ring takes the light ink (cobalt is 2.4:1 there). Extra bottom room keeps the floating button off the legal line. */}
        <footer className={cn('bg-foreground text-background [&_:focus-visible]:outline-background', esInicio && 'lg:min-h-[100svh]')}>
          <div className={cn('wrap flex flex-col justify-between pt-24 pb-28 lg:pb-16', esInicio ? 'lg:min-h-[100svh] lg:pt-[120px]' : 'lg:pt-20')}>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl">
                <h2 className="text-[clamp(30px,1.72vw+23.3px,48px)] leading-[1.1]">Cuenta de ahorros con asistente de voz.</h2>
                <p className="mt-3 text-lg text-background/80">Te guía pantalla por pantalla; la abres en menos de 3 minutos.</p>
              </div>
              {usuario ? (
                <Link to="/cuenta" className={cn(buttonVariants({ size: 'lg' }), 'bg-background text-foreground hover:bg-background/90 focus-visible:outline-background')}>
                  Ver mi resumen
                </Link>
              ) : (
                <Link to="/registro" className={cn(buttonVariants({ size: 'lg' }), 'bg-background text-foreground hover:bg-background/90 focus-visible:outline-background')}>
                  Abrir mi cuenta
                </Link>
              )}
            </div>
            <p aria-hidden="true" className={cn('mt-12 font-medium leading-[0.8] tracking-[-0.05em] select-none', esInicio ? 'text-[clamp(88px,16vw,232px)]' : 'text-[clamp(72px,9vw,128px)]')}>
              Puente
            </p>
            <div className="mt-12 flex flex-col gap-6 border-t border-background/20 pt-6 text-base text-background/80 sm:flex-row sm:items-start sm:justify-between">
              <nav aria-label="Enlaces del pie">
                <ul className="flex flex-wrap gap-x-6 gap-y-2">
                  {NAV_ITEMS.slice(1).map((item) => (
                    <li key={item.to}>
                      <Link to={item.to} className="inline-flex min-h-11 items-center hover:text-background hover:underline">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              <p className="max-w-md sm:text-right">
                © 2026 Banco Puente, banco ficticio de demostración. Pautas WCAG 2.2 AA. No ingreses datos reales.
              </p>
            </div>
          </div>
        </footer>
      </div>

      <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen} />
    </div>
  )
}
