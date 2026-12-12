import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { parseGuideStepPayload, toStepCompletedPayload } from '@/lib/guide-protocol'
import { fetchLiveKitToken } from '@/lib/livekit-session'
import { respondInLocalDemo } from '@/lib/local-demo'
import { routeTree } from '@/routeTree.gen'

function renderApp(initialPath = '/') {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  return { ...render(<RouterProvider router={router} />), router }
}

describe('guide protocol and local demo simulator', () => {
  it('validates RPC step payloads and strips extra fields for privacy', () => {
    expect(parseGuideStepPayload(null)).toBeNull()
    expect(
      parseGuideStepPayload({
        proceso: 'iniciar_sesion',
        paso: 2,
        total_pasos: 1, // invalid: paso > total_pasos
        pagina: '/login',
        elemento: 'login-cedula',
        accion: 'escribir',
        texto: 'Escribe tu cédula',
      }),
    ).toBeNull()

    const valid = parseGuideStepPayload({
      proceso: 'iniciar_sesion',
      paso: 2,
      total_pasos: 4,
      pagina: '/login',
      elemento: 'login-cedula',
      accion: 'escribir',
      texto: 'Escribe tu cédula',
    })
    expect(valid).not.toBeNull()

    // Privacy invariant: even if extra properties exist on an object, only { proceso, paso } are returned.
    const completed = toStepCompletedPayload({
      ...(valid!),
      ...({ valorSecreto: 'miClave123' } as Record<string, unknown>),
    })
    expect(completed).toEqual({ proceso: 'iniciar_sesion', paso: 2 })
    expect(Object.keys(completed)).toEqual(['proceso', 'paso'])
  })

  it('answers product requirements from guias.json and starts guided flows', () => {
    const reqs = respondInLocalDemo('¿Qué requisitos pide la tarjeta de crédito?', null)
    expect(reqs.reply).toContain('Ser mayor de 18 años')
    expect(reqs.step).toBeUndefined()

    const certFlow = respondInLocalDemo('Quiero descargar un certificado', null)
    expect(certFlow.step?.proceso).toBe('descargar_certificados')
    expect(certFlow.step?.paso).toBe(1)
  })

  it('validates LiveKit token endpoint responses and handles errors cleanly', async () => {
    const okFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        token: 'jwt-demo',
        sala: 'sala-1234',
        url: 'wss://demo.livekit.cloud',
      }),
    })
    const result = await fetchLiveKitToken('http://localhost:8787/token', okFetch as typeof fetch)
    expect(result).toEqual({
      token: 'jwt-demo',
      sala: 'sala-1234',
      url: 'wss://demo.livekit.cloud',
    })

    const badUrlFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ token: 'jwt-demo', url: 'https://not-ws.example.com' }),
    })
    await expect(
      fetchLiveKitToken('http://localhost:8787/token', badUrlFetch as typeof fetch),
    ).rejects.toThrow(/inválida/i)

    const errorFetch = vi.fn().mockResolvedValue({ ok: false, status: 500 })
    await expect(
      fetchLiveKitToken('http://localhost:8787/token', errorFetch as typeof fetch),
    ).rejects.toThrow(/500/)
  })
})

describe('AssistantPanel and Spotlight guided flow', () => {
  it('opens panel, guides login step by step without leaking typed values, and reorients on outside click', async () => {
    const user = userEvent.setup()
    renderApp('/')

    // Open slide-over assistant from floating help button
    await user.click(await screen.findByRole('button', { name: /abrir asistente puente/i }))
    const aside = screen.getByRole('complementary', { name: /asistente puente/i })
    expect(aside).toBeInTheDocument()

    // Start "Iniciar sesión" process
    const stepCard = within(aside).getByRole('region', { name: /paso actual/i })
    await user.click(within(aside).getByRole('button', { name: /iniciar sesión/i }))
    expect(within(stepCard).getByText(/paso 1 de 4/i)).toBeInTheDocument()

    // Step 1 focuses `inicio-ingresar` and completes on click -> navigates to /login
    const loginLink = document.querySelector<HTMLElement>('[data-guia="inicio-ingresar"]')!
    await waitFor(() => expect(loginLink).toHaveFocus())
    await user.click(loginLink)

    // Step 2 automatically activates on /login and focuses `login-cedula`
    await waitFor(() => expect(within(stepCard).getByText(/paso 2 de 4/i)).toBeInTheDocument())
    const cedulaInput = await screen.findByLabelText(/número de cédula/i)
    await waitFor(() => expect(cedulaInput).toHaveFocus())

    // Typing valid cédula and pressing Enter advances to Step 3 without exposing the value in chat
    await user.type(cedulaInput, '10234567{Enter}')
    await waitFor(() => expect(within(stepCard).getByText(/paso 3 de 4/i)).toBeInTheDocument())

    const chatLog = within(aside).getByRole('log')
    expect(chatLog.textContent).not.toContain('10234567')

    // Clicking outside the highlighted password input triggers calm reorientation
    const heading = screen.getByRole('heading', { name: /inicia sesión/i })
    await user.click(heading)
    await waitFor(() =>
      expect(within(aside).getByText(/casi, toca el cuadro con borde amarillo/i)).toBeInTheDocument(),
    )
  })

  it('shows "Ir a esta página" button when active step belongs to another route', async () => {
    const user = userEvent.setup()
    renderApp('/certificados')

    await user.click(await screen.findByRole('button', { name: /abrir asistente puente/i }))
    const aside = screen.getByRole('complementary', { name: /asistente puente/i })

    await user.type(within(aside).getByLabelText(/escribir mensaje/i), 'Quiero abrir cuenta{Enter}')
    const goButton = await within(aside).findByRole('button', { name: /ir a esta página \(\/\)/i })
    await user.click(goButton)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /un banco que sí se entiende/i })).toBeInTheDocument()
    })
  })
})
