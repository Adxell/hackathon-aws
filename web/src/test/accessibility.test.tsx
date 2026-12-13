import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { routeTree } from '@/routeTree.gen'

const ALL_ROUTES = [
  '/',
  '/login',
  '/registro',
  '/tarjetas/solicitar',
  '/creditos/solicitar',
  '/certificados',
  '/confirmacion?tramite=cuenta_ahorros&ref=DEMO-0001',
  '/cuenta',
  '/perfil',
] as const

const renderRoute = (path: string) => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  return render(<RouterProvider router={router} />)
}

describe('WCAG 2.2 AA accessibility invariants across Banco Puente', () => {
  it('renders semantic landmarks, skip link, single h1, demo disclaimer, and labeled fields on every route', async () => {
    // /cuenta and /perfil need a session: answer its loader like a signed-in backend with one movimiento.
    vi.stubGlobal(
      'fetch',
      vi.fn(async (path: string) =>
        Response.json(
          path === '/api/yo'
            ? { id: 'u1', cedula: '10234567', nombre: 'Ana Prueba', creado_en: '2026-12-13T15:00:00Z' }
            : path === '/api/tarjetas'
              ? [{ id: 1, nombre: 'Tarjeta Puente Oro', ultimos4: '1234', cupo: 10, usado: 5, disponible: 5, dia_corte: 15 }]
              : path === '/api/creditos'
                ? [{ id: 1, monto: 5_000_000, plazo_meses: 12, cuota: 458_400, creado_en: '2026-12-01' }]
                : path === '/api/movimientos/resumen'
                  ? { saldo: 1, ingresos: 1, gastos: 0, por_categoria: [] }
                  : { items: [{ id: 1, fecha: '2026-12-01', descripcion: 'Pago de nómina', categoria: 'Ingresos', monto: 1 }], siguiente: null },
        ),
      ),
    )
    for (const route of ALL_ROUTES) {
      renderRoute(route)

      const main = await screen.findByRole('main')
      expect(main).toHaveAttribute('id', 'contenido-principal')
      expect(screen.getByRole('banner')).toBeInTheDocument()
      expect(screen.getByRole('contentinfo')).toBeInTheDocument()
      expect(screen.getAllByRole('navigation').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByRole('link', { name: /saltar al contenido principal/i })).toHaveAttribute(
        'href',
        '#contenido-principal',
      )

      // Exactly one top-level heading per page
      const h1s = screen.getAllByRole('heading', { level: 1 })
      expect(h1s).toHaveLength(1)

      // Fictional bank disclaimer must stay visible on every route
      expect(screen.getAllByText(/fictici/i).length).toBeGreaterThanOrEqual(1)

      // Every visible form control must have an accessible name via label or aria-label
      const controls = Array.from(
        main.querySelectorAll<HTMLElement>(
          'input:not([type="hidden"]), textarea, select, [role="combobox"]',
        ),
      )
      for (const control of controls) {
        const hasAria =
          Boolean(control.getAttribute('aria-label')) ||
          Boolean(control.getAttribute('aria-labelledby'))
        const id = control.getAttribute('id')
        const hasLabel = Boolean(id && document.querySelector(`label[for="${id}"]`))
        expect(
          hasAria || hasLabel,
          `Missing accessible label on route ${route} for ${control.outerHTML.slice(0, 80)}`,
        ).toBe(true)
      }

      cleanup()
    }
    vi.unstubAllGlobals()
  })

  it('keeps spotlight interactive controls outside aria-hidden containers and provides polite live regions', async () => {
    const user = userEvent.setup()
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 20,
      y: 20,
      left: 20,
      top: 20,
      right: 320,
      bottom: 64,
      width: 300,
      height: 44,
      toJSON: () => ({}),
    })

    try {
      renderRoute('/login')
      await user.click(await screen.findByRole('button', { name: /abrir asistente puente/i }))

      // Live regions for screen readers
      const log = screen.getByRole('log', { name: /transcripción/i })
      expect(log).toHaveAttribute('aria-live', 'polite')

      // Trigger a typing step so the spotlight callout renders its continue button
      await user.type(screen.getByLabelText(/escribir mensaje/i), 'Quiero iniciar sesión{Enter}')
      await user.click(await screen.findByRole('button', { name: /ir a esta página/i }))
      const loginLink = await waitFor(() => {
        const el = document.querySelector<HTMLElement>('[data-guia="inicio-ingresar"]')
        if (!el) throw new Error('missing inicio-ingresar')
        return el
      })
      await user.click(loginLink)

      const continueBtn = await screen.findByRole('button', { name: /listo, siguiente/i })
      expect(continueBtn.closest('[aria-hidden="true"]')).toBeNull()
    } finally {
      rectSpy.mockRestore()
    }
  })

  it('enforces readable base font size (>= 18px), focus-visible outlines, and prefers-reduced-motion in CSS', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf-8')
    expect(css).toMatch(/font-size:\s*18px/)
    expect(css).toContain(':focus-visible')
    expect(css).toContain('prefers-reduced-motion: reduce')
  })
})
