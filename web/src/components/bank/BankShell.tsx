import { Link, useRouterState } from '@tanstack/react-router'
import { ShieldCheck, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import type * as React from 'react'
import { AssistantPanel } from '@/components/assistant/AssistantPanel'
import { cargarSesionSiHaceFalta, useSesion } from '@/lib/sesion'
import { cn } from '@/lib/utils'

const DARK_HERO_ROUTES = new Set(['/', '/tarjetas/solicitar', '/creditos/solicitar', '/certificados'])

const NAV_ITEMS = [
  { to: '/', label: 'Inicio' },
  { to: '/tarjetas/solicitar', label: 'Tarjetas' },
  { to: '/creditos/solicitar', label: 'Créditos' },
  { to: '/certificados', label: 'Certificados' },
] as const

export const BankShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const hasDarkHero = DARK_HERO_ROUTES.has(pathname)
  const [scrolled, setScrolled] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const usuario = useSesion()

  useEffect(cargarSesionSiHaceFalta, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const overHero = hasDarkHero && !scrolled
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
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
        >
          Saltar al contenido principal
        </a>

        <header
          className={cn(
            'fixed top-0 right-0 left-0 z-30 transition-[background-color,color,right] duration-200',
            reservePanelSpace && 'lg:right-[clamp(360px,34vw,460px)]',
            overHero
              ? 'bg-gradient-to-b from-[#0F172A]/50 to-transparent text-white'
              : 'border-b border-border/70 bg-background/92 text-secondary backdrop-blur-md',
          )}
        >
        <div className="mx-auto grid h-16 max-w-[1440px] grid-cols-[1fr_auto] items-center gap-4 px-5 sm:px-8 lg:grid-cols-[1fr_auto_1fr] lg:px-12">
          <nav aria-label="Navegación principal" className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                    overHero
                      ? active
                        ? 'bg-white/20 font-semibold text-white'
                        : 'text-white/90 hover:bg-white/15 hover:text-white'
                      : active
                        ? 'bg-card font-semibold text-primary'
                        : 'text-text-secondary hover:bg-card hover:text-secondary',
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
            className={cn(
              'inline-flex items-center rounded-full py-1 text-2xl font-extrabold tracking-[-0.04em] no-underline lg:justify-center',
              overHero ? 'text-white' : 'text-secondary',
            )}
          >
            Puente
          </Link>

          <div className="flex items-center justify-end gap-2.5">
            {usuario ? (
              <Link to="/cuenta" aria-label={`Mi cuenta, ${usuario.nombre}`} className={cn(
                'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors',
                overHero
                  ? 'bg-white text-secondary hover:bg-slate-100'
                  : 'bg-primary text-white hover:bg-[#4338ca]',
              )}>
                <UserRound className="h-4 w-4" aria-hidden="true" />
                Mi cuenta
              </Link>
            ) : (
              <>
              <Link
                to="/registro"
                data-guia="inicio-abrir-cuenta"
                className={cn(
                  'inline-flex min-h-11 items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                  overHero
                    ? 'border border-white/40 bg-[#0F172A]/45 text-white backdrop-blur-sm hover:bg-[#0F172A]/70'
                    : 'bg-secondary text-white hover:bg-[#1e293b]',
                )}
              >
                Abrir cuenta
              </Link>
              <Link
                to="/login"
                data-guia="inicio-ingresar"
                className={cn(
                  'inline-flex min-h-11 items-center justify-center rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors',
                  overHero
                    ? 'bg-white text-secondary hover:bg-slate-100'
                    : 'bg-primary text-white hover:bg-[#4338ca]',
                )}
              >
                Ingresar
              </Link>
              </>
            )}
          </div>
        </div>

        <nav
          aria-label="Navegación rápida móvil"
          className={cn(
            'flex items-center justify-center gap-1 overflow-x-auto px-4 py-1.5 lg:hidden',
            overHero ? 'border-t border-white/15' : 'border-t border-border/50',
          )}
        >
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1 text-sm font-medium',
                  overHero
                    ? active
                      ? 'bg-white/20 font-semibold text-white'
                      : 'text-white/90'
                    : active
                      ? 'bg-card font-semibold text-primary'
                      : 'text-text-secondary',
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
          hasDarkHero
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-6xl flex-1 px-4 pt-28 pb-10 sm:px-6 lg:pt-24'
        }
      >
        {!hasDarkHero ? (
          <div
            role="note"
            aria-label="Aviso de demostración"
            className="mb-6 flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-center text-sm text-muted-foreground"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <strong className="text-secondary">Banco Puente</strong> es un banco digital ficticio
              para demostración. No ingreses datos bancarios reales.
            </span>
          </div>
        ) : null}
        {children}
      </main>

        <footer className="mt-16 border-t border-border bg-card">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
            <p className="font-semibold text-secondary">
              Banco Puente — Banco digital ficticio para demostración
            </p>
            <p>
              Diseñado bajo pautas WCAG 2.2 AA. Tus datos de prueba nunca salen de tu navegador.
            </p>
          </div>
        </footer>
      </div>

      <AssistantPanel open={assistantOpen} onOpenChange={setAssistantOpen} />
    </div>
  )
}
