import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ApiError, api, type PaginaMovimientos } from '@/lib/api'
import { formatCOP } from '@/lib/format'

// Dates arrive as YYYY-MM-DD; formatting in UTC keeps the same calendar day everywhere.
export const fechaFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' })

/**
 * Movimientos in a fixed-height table with a sticky header. The next page loads when the end of the
 * list scrolls into view; the button does the same for keyboards and browsers without IntersectionObserver.
 */
export const MovimientosTabla = ({ inicial }: { inicial: PaginaMovimientos }) => {
  const [items, setItems] = useState(inicial.items)
  const [siguiente, setSiguiente] = useState(inicial.siguiente)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const contenedor = useRef<HTMLDivElement>(null)
  const final = useRef<HTMLDivElement>(null)
  const pidiendo = useRef(false) // a ref, not state: two observer callbacks in one frame must not both fetch

  // New data from the loader (seed, a new credit) starts the list again from the first page.
  useEffect(() => {
    setItems(inicial.items)
    setSiguiente(inicial.siguiente)
    setError('')
  }, [inicial])

  const cargarMas = useCallback(async () => {
    if (!siguiente || pidiendo.current) return
    pidiendo.current = true
    setCargando(true)
    setError('')
    try {
      const pagina = await api<PaginaMovimientos>(`/movimientos?cursor=${encodeURIComponent(siguiente)}`)
      setItems((previos) => [...previos, ...pagina.items])
      setSiguiente(pagina.siguiente)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No pudimos cargar más movimientos.')
    } finally {
      pidiendo.current = false
      setCargando(false)
    }
  }, [siguiente])

  useEffect(() => {
    const el = final.current
    if (!el || !siguiente || error || typeof IntersectionObserver === 'undefined') return
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) void cargarMas()
      },
      { root: contenedor.current, rootMargin: '0px 0px 160px 0px' }, // start a little before the very end
    )
    observador.observe(el)
    return () => observador.disconnect()
  }, [cargarMas, siguiente, error])

  return (
    <div className="grid gap-3">
      <div
        ref={contenedor}
        className="max-h-[28rem] overflow-auto rounded-lg border border-border"
        role="region"
        aria-label="Tabla de movimientos"
        tabIndex={0}
      >
        <table className="w-full text-left">
          <caption className="sr-only">Movimientos de prueba, del más reciente al más antiguo</caption>
          <thead className="sticky top-0 z-10 bg-card text-sm text-muted-foreground shadow-[inset_0_-1px_0_var(--color-border)]">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Fecha</th>
              <th scope="col" className="py-2 pr-4 font-medium">Descripción</th>
              <th scope="col" className="py-2 pr-4 font-medium">Categoría</th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">Monto</th>
            </tr>
          </thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className="px-4 py-2 whitespace-nowrap">{fechaFormatter.format(new Date(m.fecha))}</td>
                <td className="py-2 pr-4">{m.descripcion}</td>
                <td className="py-2 pr-4 text-muted-foreground">{m.categoria}</td>
                <td className={`py-2 pr-4 text-right whitespace-nowrap tabular-nums ${m.monto > 0 ? 'font-semibold text-emerald-700' : ''}`}>
                  {m.monto > 0 ? '+' : '−'}
                  {formatCOP(Math.abs(m.monto))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div ref={final} aria-hidden="true" className="h-px" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
          {cargando
            ? 'Cargando más movimientos…'
            : `Mostrando ${items.length} movimientos${siguiente ? '' : ', no hay más'}.`}
        </p>
        {siguiente && !cargando ? (
          <Button type="button" variant="secondary" size="sm" onClick={() => void cargarMas()}>
            Ver más movimientos
          </Button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
