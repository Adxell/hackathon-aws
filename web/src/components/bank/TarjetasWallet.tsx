import { useState } from 'react'
import type { Tarjeta } from '@/lib/api'
import { formatCOP } from '@/lib/format'
import { cn } from '@/lib/utils'

// Geometry shared with .wallet-* in app.css: each raised card sits FAN_STEP px above the one in front.
const FAN_STEP = 36
const FAN_BASE = 28

const esOro = (t: Tarjeta) => t.nombre.toLowerCase().includes('oro')

/** Fictional card face; only the last 4 digits ever appear. */
const CaraTarjeta = ({ tarjeta }: { tarjeta: Tarjeta }) => (
  <span
    className={cn(
      'flex h-full w-full flex-col justify-between overflow-hidden rounded-xl px-4 py-3 text-left shadow-lg',
      esOro(tarjeta)
        ? 'bg-gradient-to-br from-[#fde68a] via-[#fbbf24] to-[#d97706] text-secondary'
        : 'bg-gradient-to-br from-[#4338ca] via-[#312e81] to-secondary text-white',
    )}
  >
    {/* Name and digits share the top line: it is the only strip visible while the fan is open. */}
    <span className="flex w-full items-baseline justify-between gap-2 whitespace-nowrap">
      <span className="text-sm font-semibold">{tarjeta.nombre.replace(/^Tarjeta /, '')}</span>
      <span className="font-mono text-xs">•••• {tarjeta.ultimos4}</span>
    </span>
    <span className="text-xs font-medium opacity-80">Crédito · demo</span>
  </span>
)

export const TarjetasWallet = ({ tarjetas }: { tarjetas: Tarjeta[] }) => {
  // Newest card first in focus, so a card that was just approved is the one shown.
  const [seleccionadaId, setSeleccionadaId] = useState(() => tarjetas.at(-1)?.id)
  const seleccionada = tarjetas.find((t) => t.id === seleccionadaId) ?? tarjetas.at(-1)
  if (!seleccionada) return null

  const n = tarjetas.length
  const usoPct = Math.round((seleccionada.usado / seleccionada.cupo) * 100)

  return (
    <div className="grid justify-items-center gap-5">
      {/* Room for the fan is reserved only on touch screens, where it stays open (see .wallet-espacio). */}
      <div className="wallet-espacio" style={{ '--reserva': `${(n - 1) * FAN_STEP + FAN_BASE}px` } as React.CSSProperties}>
        <div
          role="group"
          aria-label="Tu billetera: elige una tarjeta para ver sus detalles"
          className="wallet relative h-[196px] w-[256px]"
        >
          <div className="wallet-back absolute inset-x-0 bottom-0 h-[178px] rounded-2xl" aria-hidden="true" />
          {tarjetas.map((t, i) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.id === seleccionada.id}
              aria-label={`${t.nombre} terminada en ${t.ultimos4}`}
              onClick={() => setSeleccionadaId(t.id)}
              style={{ '--i': i, '--n': n } as React.CSSProperties}
              className={cn(
                'wallet-card absolute top-5 left-4 h-[140px] w-[224px] cursor-pointer rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-cyan-accent',
                t.id === seleccionada.id && 'ring-4 ring-cyan-accent',
              )}
            >
              <CaraTarjeta tarjeta={t} />
            </button>
          ))}
          <div className="wallet-pocket absolute inset-x-0 bottom-0 h-[128px] rounded-2xl" aria-hidden="true">
            <span className="absolute right-5 bottom-4 text-sm font-semibold tracking-wide text-white/70">Puente</span>
          </div>
        </div>
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Pasa el cursor sobre la billetera (o tócala) y elige una tarjeta.
      </p>

      <div aria-live="polite" className="w-full rounded-2xl border border-border bg-white p-4">
        <h3 className="font-semibold text-foreground">
          {seleccionada.nombre} <span className="font-normal text-muted-foreground">terminada en {seleccionada.ultimos4}</span>
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">Disponible</p>
        <p className="text-2xl font-bold text-foreground">{formatCOP(seleccionada.disponible)}</p>
        {/* Meter on a same-hue track; the sentence below carries the values for screen readers. */}
        <div className="mt-2 h-2.5 rounded-full bg-[#e0e7ff]" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${usoPct}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Usado {formatCOP(seleccionada.usado)} de {formatCOP(seleccionada.cupo)} ({usoPct}%) · Corte el día{' '}
          {seleccionada.dia_corte}
        </p>
      </div>
    </div>
  )
}
