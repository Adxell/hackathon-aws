import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronDown, LayoutDashboard, LogOut, UserRound, UserCog } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { Usuario } from '@/lib/api'
import { enmascararCedula, formatFechaLarga } from '@/lib/format'
import { cerrarSesion } from '@/lib/sesion'
import { cn } from '@/lib/utils'

const itemClass =
  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-base font-medium text-secondary hover:bg-muted focus-visible:bg-muted'

/** Disclosure (not an ARIA menu): a button that shows the account card with its links. */
export const MiCuentaMenu = ({ usuario, overHero }: { usuario: Usuario; overHero: boolean }) => {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const salir = async () => {
    setOpen(false)
    await cerrarSesion()
    void navigate({ to: '/' })
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-sm transition-colors',
          overHero ? 'bg-white text-secondary hover:bg-slate-100' : 'bg-primary text-white hover:bg-[#4338ca]',
        )}
      >
        <UserRound className="h-4 w-4" aria-hidden="true" />
        Mi cuenta
        <ChevronDown className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={panelId}
          className="absolute top-full right-0 z-50 mt-2 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl border border-border bg-white p-4 text-secondary shadow-xl"
        >
          <p className="text-lg font-semibold">{usuario.nombre}</p>
          <dl className="mt-1 grid gap-0.5 text-sm text-muted-foreground">
            <div className="flex gap-1">
              <dt>Cédula:</dt>
              <dd>{enmascararCedula(usuario.cedula)}</dd>
            </div>
            <div className="flex gap-1">
              <dt>Cliente desde:</dt>
              <dd>{formatFechaLarga(usuario.creado_en)}</dd>
            </div>
          </dl>

          <nav aria-label="Mi cuenta" className="mt-3 border-t border-border pt-2">
            <ul className="grid gap-1">
              <li>
                <Link to="/cuenta" className={itemClass} onClick={() => setOpen(false)}>
                  <LayoutDashboard className="h-5 w-5 text-primary" aria-hidden="true" />
                  Mi resumen
                </Link>
              </li>
              <li>
                <Link to="/perfil" className={itemClass} onClick={() => setOpen(false)}>
                  <UserCog className="h-5 w-5 text-primary" aria-hidden="true" />
                  Datos y contraseña
                </Link>
              </li>
              <li>
                <button type="button" className={itemClass} onClick={salir}>
                  <LogOut className="h-5 w-5 text-primary" aria-hidden="true" />
                  Cerrar sesión
                </button>
              </li>
            </ul>
          </nav>
        </div>
      ) : null}
    </div>
  )
}
