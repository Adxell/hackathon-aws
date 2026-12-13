import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor, within } from '@testing-library/react'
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
  const usuario = { id: 'u1', cedula: '10234567', nombre: 'Ana Prueba', creado_en: '2026-12-13T15:00:00Z' }
  let tarjetas: unknown[] = []
  const creditos: unknown[] = []
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date())
  const haceDias = (n: number) => new Date(Date.parse(`${hoy}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = new URL(url, 'https://banco.test').pathname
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
        case '/api/tarjetas/solicitar':
          return json(201, { id: 9, nombre: 'Tarjeta Puente Clásica', ultimos4: '4242', cupo: 3_600_000, usado: 0, disponible: 3_600_000, dia_corte: 15 })
        case '/api/creditos/solicitar': {
          const { monto, plazo_meses } = body as { monto: number; plazo_meses: number }
          const credito = { id: creditos.length + 1, monto, plazo_meses, cuota: 458_400, creado_en: haceDias(0) }
          creditos.push(credito)
          movimientos = [{ id: 99, fecha: haceDias(0), descripcion: 'Desembolso crédito de libre inversión', categoria: 'Créditos', monto }, ...movimientos]
          return json(201, credito)
        }
        case '/api/movimientos/seed':
          movimientos = [
            { id: 2, fecha: haceDias(1), descripcion: 'Mercado del barrio', categoria: 'Mercado', monto: -50_000 },
            { id: 1, fecha: haceDias(12), descripcion: 'Pago de nómina', categoria: 'Ingresos', monto: 1_800_000 },
          ]
          tarjetas = [
            { id: 1, nombre: 'Tarjeta Puente Clásica', ultimos4: '9876', cupo: 2_500_000, usado: 2_000_000, disponible: 500_000, dia_corte: 5 },
            { id: 2, nombre: 'Tarjeta Puente Oro', ultimos4: '1234', cupo: 6_000_000, usado: 1_500_000, disponible: 4_500_000, dia_corte: 15 },
          ]
          return json(200, { movimientos: movimientos.length, tarjetas: tarjetas.length })
      }
      if (!logueado) return json(401, { detail: 'Inicia sesión para continuar.' })
      if (path === '/api/yo') return json(200, usuario)
      if (path === '/api/movimientos') return json(200, { items: movimientos, siguiente: null })
      if (path === '/api/movimientos/resumen') {
        // The server sums the whole list; the demo rows all fall inside the 30-day window.
        const lista = movimientos as { categoria: string; monto: number }[]
        const gastos = -lista.filter((m) => m.monto < 0).reduce((t, m) => t + m.monto, 0)
        const porCategoria = new Map<string, number>()
        for (const m of lista) if (m.monto < 0) porCategoria.set(m.categoria, (porCategoria.get(m.categoria) ?? 0) - m.monto)
        return json(200, {
          saldo: lista.reduce((t, m) => t + m.monto, 0),
          ingresos: lista.filter((m) => m.monto > 0).reduce((t, m) => t + m.monto, 0),
          gastos,
          por_categoria: [...porCategoria].map(([categoria, total]) => ({ categoria, total, porcentaje: Math.round((total / gastos) * 100) })),
        })
      }
      if (path === '/api/tarjetas') return json(200, tarjetas)
      if (path === '/api/creditos') return json(200, creditos)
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
    // Header swaps Ingresar/Abrir cuenta for a single Mi cuenta button once signed in.
    expect(screen.getByRole('button', { name: /^mi cuenta$/i })).toHaveAttribute('aria-expanded', 'false')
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

  it('opens the Mi cuenta panel with account data, closes on Escape, and signs out from it', async () => {
    fakeBackend({ claveValida: 'x', sesion: true })
    const user = userEvent.setup()
    const { router } = renderAt('/')

    const boton = await screen.findByRole('button', { name: /^mi cuenta$/i })
    await user.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('•••• 4567')).toBeInTheDocument()
    expect(screen.getByText(/13 de diciembre de 2026/i)).toBeInTheDocument()
    expect(screen.queryByText('10234567')).not.toBeInTheDocument() // full cédula never shown

    await user.keyboard('{Escape}')
    expect(boton).toHaveAttribute('aria-expanded', 'false')
    expect(boton).toHaveFocus()

    await user.click(boton)
    await user.click(screen.getByRole('link', { name: 'Mi resumen' }))
    await screen.findByRole('heading', { name: /hola, ana prueba/i })
    expect(screen.queryByText(/cliente desde/i)).not.toBeInTheDocument() // panel closed on navigation

    await user.click(screen.getByRole('button', { name: /^mi cuenta$/i }))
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

  it('fills the /cuenta dashboard, spending ranking and cards after generating demo data', async () => {
    const backend = fakeBackend({ claveValida: 'clave-segura-1', sesion: true })
    const user = userEvent.setup()
    renderAt('/cuenta')

    expect(await screen.findByText(/aún no tienes movimientos ni tarjetas/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /generar datos de prueba/i }))
    expect(await screen.findByRole('cell', { name: /pago de nómina/i })).toBeInTheDocument()
    expect(screen.getByText(/creamos 2 movimientos y tus tarjetas/i)).toBeInTheDocument()

    const resumen = within(screen.getByRole('region', { name: 'Resumen' }))
    expect(resumen.getByText('Saldo disponible').nextElementSibling).toHaveTextContent(/1\.750\.000/)
    expect(resumen.getByText('Ingresos').nextElementSibling).toHaveTextContent(/\+\$\s?1\.800\.000/)
    expect(resumen.getByText('Gastos').nextElementSibling).toHaveTextContent(/−\$\s?50\.000/)
    expect(resumen.getByText('Cupo disponible').nextElementSibling).toHaveTextContent(/5\.000\.000/)

    // Only spending is ranked: the salary (income) never shows up as a category bar.
    const ranking = within(screen.getByRole('list', { name: /gastos por categoría/i }))
    expect(ranking.getAllByRole('listitem')).toHaveLength(1)
    expect(ranking.getByText('Mercado')).toBeInTheDocument()
    expect(ranking.getByText('(100%)')).toBeInTheDocument()

    // Wallet: the newest card is shown first; picking another one swaps the details.
    const billetera = within(screen.getByRole('group', { name: /tu billetera/i }))
    const oro = billetera.getByRole('button', { name: 'Tarjeta Puente Oro terminada en 1234' })
    const clasica = billetera.getByRole('button', { name: 'Tarjeta Puente Clásica terminada en 9876' })
    expect(oro).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: /tarjeta puente oro terminada en 1234/i })).toBeInTheDocument()
    expect(screen.getByText(/usado \$\s?1\.500\.000 de \$\s?6\.000\.000 \(25%\) · corte el día 15/i)).toBeInTheDocument()

    await user.click(clasica)
    expect(clasica).toHaveAttribute('aria-pressed', 'true')
    expect(oro).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('heading', { name: /tarjeta puente clásica terminada en 9876/i })).toBeInTheDocument()
    expect(screen.getByText(/usado \$\s?2\.000\.000 de \$\s?2\.500\.000 \(80%\) · corte el día 5/i)).toBeInTheDocument()
    expect(backend.calls.map((c) => c.path)).toContain('/api/movimientos/seed')
  })

  it('saves a requested credit card for a signed-in user, sending only ocupación and ingresos', async () => {
    const backend = fakeBackend({ claveValida: 'x', sesion: true })
    const user = userEvent.setup()
    renderAt('/tarjetas/solicitar')

    await screen.findByText(/solo para calcular tu cupo/i)
    const ocupacion = screen.getByRole('combobox', { name: /ocupación/i })
    ocupacion.focus()
    await user.keyboard('{ArrowDown}{Enter}')
    await user.type(screen.getByLabelText(/ingresos mensuales/i), '1800000')
    await user.click(screen.getByRole('button', { name: /usar cédula de ejemplo/i }))
    await user.click(screen.getByRole('button', { name: /enviar solicitud/i }))

    await screen.findByRole('heading', { name: /tu tarjeta quedó guardada/i })
    expect(screen.getByText('TDC-4242')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /ver mis tarjetas/i })).toHaveAttribute('href', '/cuenta')
    expect(backend.calls.find((c) => c.path === '/api/tarjetas/solicitar')?.body).toEqual({
      ocupacion: 'empleado',
      ingresos: 1_800_000,
    })
  })

  it('keeps the card request as a demo for visitors and invites them to sign in', async () => {
    const backend = fakeBackend({ claveValida: 'x' })
    renderAt('/tarjetas/solicitar')
    expect(await screen.findByRole('link', { name: /inicia sesión/i })).toHaveAttribute('href', '/login')
    expect(backend.calls.map((c) => c.path)).not.toContain('/api/tarjetas/solicitar')
  })

  it('registers a loan for a signed-in user without sending ingresos, and lists it on /cuenta', async () => {
    const backend = fakeBackend({ claveValida: 'x', sesion: true })
    const user = userEvent.setup()
    renderAt('/creditos/solicitar')

    await screen.findByText(/tus ingresos no salen de tu navegador/i)
    await user.type(screen.getByLabelText(/cuánto dinero necesitas/i), '5000000')
    screen.getByRole('combobox', { name: /plazo para pagar/i }).focus()
    await user.keyboard('{ArrowDown}{Enter}')
    await user.type(screen.getByLabelText(/ingresos mensuales/i), '2500000')
    await user.click(screen.getByRole('button', { name: /enviar solicitud de crédito/i }))

    await screen.findByRole('heading', { name: /tu crédito quedó registrado/i })
    expect(screen.getByText('CRD-1')).toBeInTheDocument()
    expect(backend.calls.find((c) => c.path === '/api/creditos/solicitar')?.body).toEqual({ monto: 5_000_000, plazo_meses: 12 })

    await user.click(screen.getByRole('link', { name: /ver mis créditos/i }))
    const seccion = (await screen.findByRole('heading', { name: /mis créditos/i })).closest('[data-slot="card"]') as HTMLElement
    expect(within(seccion).getByRole('heading', { name: /crédito de \$\s?5\.000\.000/i })).toBeInTheDocument()
    expect(within(seccion).getByText(/\$\s?458\.400/)).toBeInTheDocument()
    expect(within(seccion).getByText(/12 meses · solicitado el/i)).toBeInTheDocument()
  })

  it('keeps the loan request as a demo for visitors and invites them to sign in', async () => {
    const backend = fakeBackend({ claveValida: 'x' })
    renderAt('/creditos/solicitar')
    expect(await screen.findByRole('link', { name: /inicia sesión/i })).toHaveAttribute('href', '/login')
    expect(backend.calls.map((c) => c.path)).not.toContain('/api/creditos/solicitar')
  })

  it('shows account data and changes the password on /perfil', async () => {
    fakeBackend({ claveValida: 'clave-segura-1', sesion: true })
    const user = userEvent.setup()
    renderAt('/perfil')

    await screen.findByRole('heading', { name: /datos de tu cuenta/i })
    expect(screen.queryByRole('button', { name: /cerrar sesión/i })).not.toBeInTheDocument() // only in the Mi cuenta menu
    expect(screen.getByText('Cliente desde').nextElementSibling).toHaveTextContent(/13 de diciembre de 2026/i)

    await user.type(screen.getByLabelText(/contraseña actual/i), 'equivocada')
    await user.type(screen.getByLabelText(/nueva contraseña/i), 'nueva-clave-2')
    await user.click(screen.getByRole('button', { name: /^cambiar contraseña$/i }))
    expect(await screen.findByText(/contraseña actual no es correcta/i)).toBeInTheDocument()

    await user.clear(screen.getByLabelText(/contraseña actual/i))
    await user.type(screen.getByLabelText(/contraseña actual/i), 'clave-segura-1')
    await user.click(screen.getByRole('button', { name: /^cambiar contraseña$/i }))
    expect(await screen.findByText(/tu contraseña se cambió/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/contraseña actual/i)).toHaveValue('')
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
