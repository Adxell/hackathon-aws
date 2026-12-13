import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import guias from '../../../data/guias.json'
import { formatCurrencyDisplay, parseCurrencyDigits } from '@/components/ui/currency-input'
import { buildDemoCertificatePdf, CERTIFICATE_OPTIONS } from '@/lib/certificate-pdf'
import { estimateMonthlyPayment } from '@/lib/format'
import { routeTree } from '@/routeTree.gen'

interface FakeCall {
  path: string
  body: unknown
}

/** In-memory stand-in for the FastAPI backend so route tests exercise the real fetch flow. */
const fakeBackend = ({ claveValida, sesion = false }: { claveValida: string; sesion?: boolean }) => {
  const calls: FakeCall[] = []
  let logueado = sesion
  let movimientos: unknown[] = []
  const json = (status: number, data?: unknown) =>
    new Response(data === undefined ? null : JSON.stringify(data), { status })
  const usuario = { id: 'u1', cedula: '10234567', nombre: 'Ana Prueba' }

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init?: RequestInit) => {
      const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ path, body })
      const { clave, clave_actual } = (body ?? {}) as { clave?: string; clave_actual?: string }
      switch (path) {
        case '/api/auth/ingresar':
          if (clave !== claveValida) return json(401, { detail: 'Cédula o contraseña incorrecta.' })
          logueado = true
          return json(200, usuario)
        case '/api/auth/salir':
          logueado = false
          return json(204)
        case '/api/auth/registro':
          logueado = true
          return json(201, usuario)
        case '/api/auth/clave':
          if (clave_actual !== claveValida) return json(401, { detail: 'La contraseña actual no es correcta.' })
          return json(200, usuario)
        case '/api/movimientos/seed':
          movimientos = [
            { id: 2, fecha: '2026-12-12', descripcion: 'Mercado del barrio', categoria: 'Mercado', monto: -50_000 },
            { id: 1, fecha: '2026-12-01', descripcion: 'Pago de nómina', categoria: 'Ingresos', monto: 1_800_000 },
          ]
          return json(200, movimientos)
      }
      if (!logueado) return json(401, { detail: 'Inicia sesión para continuar.' })
      if (path === '/api/yo') return json(200, usuario)
      if (path === '/api/movimientos') return json(200, movimientos)
      return json(500)
    }),
  )
  return { calls }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const renderAt = (initialPath: string) => {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  const view = render(<RouterProvider router={router} />)
  return { ...view, router }
}

describe('format helpers', () => {
  it('returns 0 for non-positive principal or months and positive installment otherwise', () => {
    expect(estimateMonthlyPayment(0, 12)).toBe(0)
    expect(estimateMonthlyPayment(5_000_000, 0)).toBe(0)
    const monthly = estimateMonthlyPayment(5_000_000, 24)
    expect(monthly).toBeGreaterThan(200_000)
    expect(monthly).toBeLessThan(300_000)
  })

  it('parses and formats currency input digits cleanly', () => {
    expect(parseCurrencyDigits('$001.800.000 COP')).toBe('1800000')
    expect(parseCurrencyDigits('')).toBe('')
    expect(formatCurrencyDisplay('')).toBe('')
    expect(formatCurrencyDisplay('15000')).toBe('$15.000')
    expect(formatCurrencyDisplay('5000000')).toBe('$5.000.000')
  })
})

describe('Banco Puente flows and data-guia contract', () => {
  it('renders every data-guia selector declared in data/guias.json on its route', async () => {
    const user = userEvent.setup()
    const elementsByRoute = new Map<string, string[]>()

    for (const guide of guias) {
      for (const step of guide.pasos) {
        const list = elementsByRoute.get(step.pagina) ?? []
        list.push(step.elemento)
        elementsByRoute.set(step.pagina, list)
      }
    }

    for (const [route, expectedIds] of elementsByRoute.entries()) {
      const { container, unmount } = renderAt(route)
      await waitFor(() => {
        expect(container.querySelector('#contenido-principal')).toBeInTheDocument()
      })

      if (route === '/registro') {
        // Stage 1 elements are visible before submitting personal data.
        const stage1Ids = expectedIds.filter((id) => !id.endsWith('codigo') && !id.endsWith('confirmar'))
        for (const id of stage1Ids) {
          expect(container.querySelector(`[data-guia="${id}"]`), `missing ${id} on ${route}`).toBeTruthy()
        }

        await user.type(screen.getByLabelText(/nombre completo/i), 'María Gómez')
        await user.type(screen.getByLabelText(/número de cédula/i), '52123456')
        await user.type(screen.getByLabelText(/número de celular/i), '3001234567')
        await user.type(screen.getByLabelText(/crea una contraseña/i), 'clave-segura-1')
        await user.click(screen.getByRole('button', { name: /continuar/i }))

        const stage2Ids = expectedIds.filter((id) => id.endsWith('codigo') || id.endsWith('confirmar'))
        for (const id of stage2Ids) {
          expect(container.querySelector(`[data-guia="${id}"]`), `missing ${id} on ${route} stage 2`).toBeTruthy()
        }
      } else {
        for (const id of expectedIds) {
          expect(container.querySelector(`[data-guia="${id}"]`), `missing ${id} on ${route}`).toBeTruthy()
        }
      }

      unmount()
    }
  })

  it('logs in through the API, shows API errors and never puts credentials in the URL', async () => {
    const backend = fakeBackend({ claveValida: 'miClaveSecreta' })
    const user = userEvent.setup()
    const { router } = renderAt('/login')

    const submitBtn = await screen.findByRole('button', { name: /^ingresar$/i })
    await user.click(submitBtn)
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(backend.calls.filter((c) => c.path !== '/api/yo')).toHaveLength(0)

    await user.type(screen.getByLabelText(/número de cédula/i), '10234567')
    await user.type(screen.getByLabelText(/^contraseña$/i), 'claveEquivocada')
    await user.click(submitBtn)
    expect(await screen.findByText(/cédula o contraseña incorrecta/i)).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/^contraseña$/i))
    await user.type(screen.getByLabelText(/^contraseña$/i), 'miClaveSecreta')
    await user.click(submitBtn)

    await screen.findByRole('heading', { name: /hola, ana prueba/i })
    expect(router.state.location.pathname).toBe('/cuenta')
    // Header swaps Ingresar/Abrir cuenta for a single Mi cuenta link once signed in.
    expect(screen.getByRole('link', { name: /mi cuenta, ana prueba/i })).toHaveAttribute('href', '/cuenta')
    expect(screen.queryByRole('link', { name: /^ingresar$/i })).not.toBeInTheDocument()
    expect(router.state.location.href).not.toContain('10234567')
    expect(router.state.location.href).not.toContain('miClaveSecreta')
    expect(backend.calls.filter((c) => c.path === '/api/auth/ingresar').at(-1)?.body).toEqual({
      cedula: '10234567',
      clave: 'miClaveSecreta',
    })
  })

  it('registers through the API after the demo code and lands on /cuenta', async () => {
    const backend = fakeBackend({ claveValida: 'clave-segura-1' })
    const user = userEvent.setup()
    const { router } = renderAt('/registro')

    await user.type(await screen.findByLabelText(/nombre completo/i), 'Ana Prueba')
    await user.type(screen.getByLabelText(/número de cédula/i), '10234567')
    await user.type(screen.getByLabelText(/número de celular/i), '3001234567')
    await user.type(screen.getByLabelText(/crea una contraseña/i), 'corta')
    await user.click(screen.getByRole('button', { name: /continuar/i }))
    expect(await screen.findByText(/al menos 8 caracteres/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/crea una contraseña/i), '-mas-larga')
    await user.click(screen.getByRole('button', { name: /continuar/i }))
    await user.type(await screen.findByLabelText(/código de verificación/i), '123456')
    await user.click(screen.getByRole('button', { name: /confirmar apertura/i }))

    await screen.findByRole('heading', { name: /hola, ana prueba/i })
    expect(router.state.location.pathname).toBe('/cuenta')
    expect(backend.calls.find((c) => c.path === '/api/auth/registro')?.body).toEqual({
      cedula: '10234567',
      nombre: 'Ana Prueba',
      clave: 'corta-mas-larga',
    })
  })

  it('shows Mi cuenta for a returning session and Ingresar again after salir', async () => {
    fakeBackend({ claveValida: 'x', sesion: true })
    const user = userEvent.setup()
    const { router } = renderAt('/')
    await user.click(await screen.findByRole('link', { name: /mi cuenta, ana prueba/i }))
    await screen.findByRole('heading', { name: /hola, ana prueba/i })
    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }))
    expect(await screen.findByRole('link', { name: /^ingresar$/i })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('sends a signed-out visitor from /cuenta to /login', async () => {
    fakeBackend({ claveValida: 'x', sesion: false })
    const { router } = renderAt('/cuenta')
    await screen.findByRole('heading', { name: /inicia sesión/i })
    expect(router.state.location.pathname).toBe('/login')
  })

  it('seeds demo transactions and changes the password from /cuenta', async () => {
    const backend = fakeBackend({ claveValida: 'clave-segura-1', sesion: true })
    const user = userEvent.setup()
    renderAt('/cuenta')

    expect(await screen.findByText(/aún no tienes movimientos/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /generar movimientos de prueba/i }))
    expect(await screen.findByRole('cell', { name: /pago de nómina/i })).toBeInTheDocument()
    expect(screen.getByText(/creamos 2 movimientos/i)).toBeInTheDocument()
    expect(screen.getByText(/1\.750\.000/)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/contraseña actual/i), 'equivocada')
    await user.type(screen.getByLabelText(/nueva contraseña/i), 'nueva-clave-2')
    await user.click(screen.getByRole('button', { name: /^cambiar contraseña$/i }))
    expect(await screen.findByText(/contraseña actual no es correcta/i)).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/contraseña actual/i))
    await user.type(screen.getByLabelText(/contraseña actual/i), 'clave-segura-1')
    await user.click(screen.getByRole('button', { name: /^cambiar contraseña$/i }))
    expect(await screen.findByText(/tu contraseña se cambió/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña actual/i)).toHaveValue('')
    expect(backend.calls.map((c) => c.path)).toContain('/api/movimientos/seed')
  })

  it('supports simulated document upload and custom keyboard Select on credit card request', async () => {
    const user = userEvent.setup()
    renderAt('/tarjetas/solicitar')

    const selectTrigger = await screen.findByRole('combobox', { name: /ocupación/i })
    const onChange = vi.fn()
    selectTrigger.addEventListener('change', onChange)

    selectTrigger.focus()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(selectTrigger).toHaveTextContent(/empleado o empleada/i)
    expect(onChange).toHaveBeenCalledTimes(1)

    const ingresosInput = screen.getByLabelText(/ingresos mensuales/i)
    await user.type(ingresosInput, '2000000')
    expect(ingresosInput).toHaveValue('$2.000.000')
    await user.click(screen.getByRole('button', { name: /usar cédula de ejemplo/i }))
    expect(screen.getByText(/cedula-ejemplo-demo\.pdf/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /enviar solicitud/i }))
    await screen.findByRole('heading', { name: /solicitud de tarjeta fue enviada/i })
  })

  it('builds a valid masked PDF certificate and downloads from /certificados', async () => {
    const pdf = buildDemoCertificatePdf({
      option: CERTIFICATE_OPTIONS[0]!,
      cedula: '10234567',
      referencia: 'CERT-1234',
      fecha: '2026-12-11',
    })
    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true)
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true)
    expect(pdf).toContain('****4567')
    expect(pdf).not.toContain('10234567')

    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:demo-pdf')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    try {
      const user = userEvent.setup()
      renderAt('/certificados')

      const downloadBtn = await screen.findByRole('button', { name: /descargar certificado/i })
      await user.click(downloadBtn)
      expect(screen.getAllByRole('alert')).toHaveLength(2)

      await user.click(screen.getByRole('combobox', { name: /tipo de certificado/i }))
      await user.click(screen.getByRole('option', { name: /paz y salvo de crédito/i }))
      await user.type(screen.getByLabelText(/número de cédula/i), '52987654')
      await user.click(downloadBtn)

      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(screen.getByText(/tu certificado se descargó correctamente/i)).toBeInTheDocument()
      expect(screen.getByText(/\*\*\*\*7654/)).toBeInTheDocument()
    } finally {
      createObjectURL.mockRestore()
      revokeObjectURL.mockRestore()
      clickSpy.mockRestore()
    }
  })
})
