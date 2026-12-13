import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import guias from '../../../data/guias.json'
import { formatCurrencyDisplay, parseCurrencyDigits } from '@/components/ui/currency-input'
import { buildDemoCertificatePdf, CERTIFICATE_OPTIONS } from '@/lib/certificate-pdf'
import { estimateMonthlyPayment } from '@/lib/format'
import { routeTree } from '@/routeTree.gen'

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

  it('validates login fields and navigates to confirmation without leaking credentials in URL', async () => {
    const user = userEvent.setup()
    const { router } = renderAt('/login')

    const submitBtn = await screen.findByRole('button', { name: /^ingresar$/i })
    await user.click(submitBtn)
    expect(screen.getAllByRole('alert')).toHaveLength(2)

    await user.type(screen.getByLabelText(/número de cédula/i), '10234567')
    await user.type(screen.getByLabelText(/^contraseña$/i), 'miClaveSecreta')
    await user.click(submitBtn)

    await screen.findByRole('heading', { name: /bienvenido a tu cuenta/i })
    expect(router.state.location.pathname).toBe('/confirmacion')
    expect(router.state.location.href).not.toContain('10234567')
    expect(router.state.location.href).not.toContain('miClaveSecreta')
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
