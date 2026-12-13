import type { Movimiento } from '@/lib/api'

export interface GastoCategoria {
  categoria: string
  total: number
  porcentaje: number
}

export interface Resumen {
  saldo: number
  ingresos: number
  gastos: number
  porCategoria: GastoCategoria[]
}

/** Totals for the dashboard; `ingresos`, `gastos` and the categories cover the `dias` before `hoy`. */
export const resumirMovimientos = (movimientos: Movimiento[], hoy: string, dias = 30): Resumen => {
  // ISO dates compare correctly as strings; UTC arithmetic avoids time-zone drift.
  const desde = new Date(Date.parse(`${hoy}T00:00:00Z`) - dias * 86_400_000).toISOString().slice(0, 10)
  const recientes = movimientos.filter((m) => m.fecha > desde && m.fecha <= hoy)
  const gastosPorCategoria = new Map<string, number>()
  let ingresos = 0
  let gastos = 0
  for (const m of recientes) {
    if (m.monto > 0) {
      ingresos += m.monto
    } else {
      gastos -= m.monto
      gastosPorCategoria.set(m.categoria, (gastosPorCategoria.get(m.categoria) ?? 0) - m.monto)
    }
  }
  const porCategoria = [...gastosPorCategoria]
    .map(([categoria, total]) => ({ categoria, total, porcentaje: gastos ? Math.round((total / gastos) * 100) : 0 }))
    .sort((a, b) => b.total - a.total || a.categoria.localeCompare(b.categoria))
  return { saldo: movimientos.reduce((t, m) => t + m.monto, 0), ingresos, gastos, porCategoria }
}

/** Today's date (YYYY-MM-DD) in Colombia, matching the dates the backend stores. */
export const hoyEnBogota = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
