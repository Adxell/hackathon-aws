import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MovimientosTabla } from '@/components/bank/MovimientosTabla'

const fila = (id: number) => ({ id, fecha: '2026-12-01', descripcion: `Movimiento ${id}`, categoria: 'Comida', monto: -1_000 })
const primera = { items: Array.from({ length: 20 }, (_, i) => fila(40 - i)), siguiente: '2026-12-01_21' }

const backend = () => {
  const urls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      urls.push(url)
      // Second page: 5 rows and no cursor, so the list ends there.
      return Response.json({ items: Array.from({ length: 5 }, (_, i) => fila(20 - i)), siguiente: null })
    }),
  )
  return urls
}

afterEach(() => vi.unstubAllGlobals())

describe('MovimientosTabla', () => {
  it('loads the next page when the end of the table scrolls into view, only once', async () => {
    const urls = backend()
    let avisar: IntersectionObserverCallback = () => {}
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: IntersectionObserverCallback) {
          avisar = cb
        }
        observe() {}
        disconnect() {}
      },
    )
    render(<MovimientosTabla inicial={primera} />)
    const tabla = screen.getByRole('region', { name: 'Tabla de movimientos' })
    expect(within(tabla).getAllByRole('row')).toHaveLength(21) // header + 20

    const visible = [{ isIntersecting: true }] as IntersectionObserverEntry[]
    await act(async () => {
      avisar(visible, {} as IntersectionObserver)
      avisar(visible, {} as IntersectionObserver) // a second callback in the same frame must not fetch twice
    })

    expect(urls).toEqual(['/api/movimientos?cursor=2026-12-01_21'])
    expect(within(tabla).getAllByRole('row')).toHaveLength(26)
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando 25 movimientos, no hay más.')
    expect(screen.queryByRole('button', { name: /ver más movimientos/i })).not.toBeInTheDocument()
  })

  it('offers a button that loads the next page for keyboards and older browsers', async () => {
    const urls = backend()
    render(<MovimientosTabla inicial={primera} />)
    expect(screen.getByRole('status')).toHaveTextContent('Mostrando 20 movimientos.')
    await userEvent.setup().click(screen.getByRole('button', { name: /ver más movimientos/i }))
    expect(await screen.findByRole('cell', { name: 'Movimiento 16' })).toBeInTheDocument()
    expect(urls).toHaveLength(1)
  })

  it('shows the server message when a page fails, without losing the rows already shown', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ detail: 'Hiciste demasiadas solicitudes. Espera 30 segundos e inténtalo de nuevo.' }, { status: 429 })))
    render(<MovimientosTabla inicial={primera} />)
    await userEvent.setup().click(screen.getByRole('button', { name: /ver más movimientos/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/espera 30 segundos/i)
    expect(screen.getAllByRole('row')).toHaveLength(21)
  })
})
