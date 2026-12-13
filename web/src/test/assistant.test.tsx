import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import { AssistantPanel } from '@/components/assistant/AssistantPanel'
import { parseGuideStepPayload, toStepCompletedPayload } from '@/lib/guide-protocol'
import {
  fetchAssistantDataToken,
  fetchLiveKitToken,
  LiveKitAssistantSession,
  type LiveKitSessionCallbacks,
} from '@/lib/livekit-session'
import { respondInLocalDemo } from '@/lib/local-demo'
import { routeTree } from '@/routeTree.gen'

const renderApp = (initialPath = '/') => {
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
    expect(okFetch.mock.calls[0]?.[1]?.body).toBe('{}')

    await fetchLiveKitToken('http://localhost:8787/token', okFetch as typeof fetch, 'a.b.c')
    expect(JSON.parse(okFetch.mock.calls[1]?.[1]?.body)).toEqual({ mcp_token: 'a.b.c' })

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

  it('gets the assistant data token only for a signed-in user', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ token: 'a.b.c', expira_en: 1800 })))
    expect(await fetchAssistantDataToken()).toBe('a.b.c')
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ detail: 'Inicia sesión' }, { status: 401 })))
    expect(await fetchAssistantDataToken()).toBeUndefined()
    vi.unstubAllGlobals()
  })
})

describe('AssistantPanel and Spotlight guided flow', () => {
  it('opens panel, guides login step by step without leaking typed values, and reorients on outside click', async () => {
    const user = userEvent.setup()
    renderApp('/')

    // Open slide-over assistant from floating help button (without quick-guide chip bar)
    await user.click(await screen.findByRole('button', { name: /abrir asistente puente/i }))
    const aside = screen.getByRole('complementary', { name: /asistente puente/i })
    expect(aside).toBeInTheDocument()
    expect(within(aside).queryByText(/guías paso a paso/i)).not.toBeInTheDocument()

    // Start "Iniciar sesión" process via chat
    await user.type(within(aside).getByLabelText(/escribir mensaje/i), 'Quiero iniciar sesión{Enter}')
    const stepCard = await within(aside).findByRole('region', { name: /paso actual/i })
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
      expect(screen.getByRole('heading', { name: /la cuenta de ahorros que te guía paso a paso/i })).toBeInTheDocument()
    })
  })

  it('advances typing steps with Enter without premature submit and via the callout continue button', async () => {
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
      renderApp('/creditos/solicitar')
      await user.click(await screen.findByRole('button', { name: /abrir asistente puente/i }))
      const aside = screen.getByRole('complementary', { name: /asistente puente/i })

      // Start credit guide via chat and navigate to Step 1
      await user.type(
        within(aside).getByLabelText(/escribir mensaje/i),
        'Quiero solicitar crédito de libre inversión{Enter}',
      )
      const stepCard = await within(aside).findByRole('region', { name: /paso actual/i })
      // Step 1 is on '/', navigate back via step card or trigger Step 2 directly via clicking home CTA
      await user.click(within(stepCard).getByRole('button', { name: /ir a esta página/i }))
      const creditBtn = await waitFor(() => {
        const el = document.querySelector<HTMLElement>('[data-guia="inicio-creditos"]')
        if (!el) throw new Error('missing inicio-creditos')
        return el
      })
      await user.click(creditBtn)

      await waitFor(() => expect(within(stepCard).getByText(/paso 2 de 5/i)).toBeInTheDocument())
      const montoInput = await screen.findByLabelText(/¿cuánto dinero necesitas\?/i)

      // Clicking "Listo, siguiente" while empty shows an inline warning instead of advancing
      const continueBtn = await screen.findByRole('button', { name: /listo, siguiente/i })
      await user.click(continueBtn)
      expect(await screen.findByText(/primero escribe un dato/i)).toBeInTheDocument()
      expect(within(stepCard).getByText(/paso 2 de 5/i)).toBeInTheDocument()

      // Typing an amount and clicking "Listo, siguiente" advances to Step 3 cleanly
      await user.type(montoInput, '4000000')
      await user.click(continueBtn)
      await waitFor(() => expect(within(stepCard).getByText(/paso 3 de 5/i)).toBeInTheDocument())
      expect(screen.queryByText(/elige en cuántos meses quieres pagarlo/i)).not.toBeInTheDocument()

      // Selecting a term on Step 3 advances to Step 4, and pressing Enter advances without premature submit
      await user.click(screen.getByRole('combobox', { name: /plazo para pagar/i }))
      await user.click(screen.getByRole('option', { name: /24 meses/i }))
      await waitFor(() => expect(within(stepCard).getByText(/paso 4 de 5/i)).toBeInTheDocument())

      const ingresosInput = screen.getByLabelText(/ingresos mensuales aproximados/i)
      await user.type(ingresosInput, '2500000{Enter}')
      await waitFor(() => expect(within(stepCard).getByText(/paso 5 de 5/i)).toBeInTheDocument())
      expect(screen.getByRole('button', { name: /enviar solicitud de crédito/i })).toBeInTheDocument()
    } finally {
      rectSpy.mockRestore()
    }
  })

  it('closes the assistant panel when the user says they do not need anything else', async () => {
    const user = userEvent.setup()
    renderApp('/')

    await user.click(await screen.findByRole('button', { name: /abrir asistente puente/i }))
    const aside = screen.getByRole('complementary', { name: /asistente puente/i })

    await user.type(
      within(aside).getByLabelText(/escribir mensaje/i),
      'No gracias, ya terminé{Enter}',
    )

    await waitFor(
      () => {
        expect(screen.queryByRole('complementary', { name: /asistente puente/i })).not.toBeInTheDocument()
      },
      { timeout: 2500 },
    )
    expect(screen.getByRole('button', { name: /abrir asistente puente/i })).toBeInTheDocument()
  })

  it('shows live user speech in blue while speaking and switches to orange when assistant speaks', async () => {
    const onOpenChange = vi.fn()
    const setMicSpy = vi
      .spyOn(LiveKitAssistantSession.prototype, 'setMicEnabled')
      .mockResolvedValue(false)
    let capturedCallbacks: LiveKitSessionCallbacks | null = null
    const connectSpy = vi
      .spyOn(LiveKitAssistantSession.prototype, 'connect')
      .mockImplementation(async function (this: LiveKitAssistantSession) {
        capturedCallbacks = (this as unknown as { callbacks: LiveKitSessionCallbacks }).callbacks
        capturedCallbacks.onStatusChange('listening')
      })
    const micSpy = vi.spyOn(LiveKitAssistantSession.prototype, 'isMicEnabled').mockReturnValue(true)
    const disconnectSpy = vi
      .spyOn(LiveKitAssistantSession.prototype, 'disconnect')
      .mockResolvedValue()

    try {
      const router = createRouter({
        routeTree,
        history: createMemoryHistory({ initialEntries: ['/'] }),
      })
      render(
        <RouterProvider
          router={router}
          InnerWrap={({ children }) => (
            <>
              {children}
              <AssistantPanel open onOpenChange={onOpenChange} tokenUrl="http://localhost:8787/token" />
            </>
          )}
        />,
      )

      await waitFor(() => expect(capturedCallbacks).not.toBeNull())
      const dock = await screen.findByTestId('voice-dock')

      // User starts speaking -> live interim words appear in blue state
      act(() => {
        capturedCallbacks!.onStatusChange('user_speaking')
        capturedCallbacks!.onTranscript({
          segmentId: 'seg-user-1',
          role: 'user',
          text: 'hola, ¿me puedes...',
          isFinal: false,
        })
      })
      expect(dock).toHaveAttribute('data-voice-state', 'user_speaking')
      // Mobile aura mirrors the dock: blue while the user speaks
      expect(screen.getByTestId('voice-aura')).toHaveAttribute('data-state', 'user')
      // Transcript stays in the DOM for screen readers even though mobile shows the aura
      expect(screen.getByRole('log', { name: 'Transcripción de la conversación' })).toBeInTheDocument()
      expect(screen.getByTestId('voice-live-text')).toHaveTextContent('hola, ¿me puedes...')

      // User finishes speaking -> finalized bubble moves to chat log
      act(() => {
        capturedCallbacks!.onTranscript({
          segmentId: 'seg-user-1',
          role: 'user',
          text: 'hola, ¿me puedes ayudar?',
          isFinal: true,
        })
      })
      expect(screen.getByText('hola, ¿me puedes ayudar?')).toBeInTheDocument()

      // Assistant starts speaking -> dock shifts to orange state
      act(() => {
        capturedCallbacks!.onStatusChange('speaking')
      })
      expect(dock).toHaveAttribute('data-voice-state', 'speaking')
      expect(screen.getByTestId('voice-live-text')).toHaveTextContent(/está hablando/i)
      expect(screen.getByTestId('voice-aura')).toHaveAttribute('data-state', 'speaking')

      // Agent-driven navigation must keep the same live session (Effect Events, no reconnect)
      act(() => {
        capturedCallbacks!.onNavigate('/login')
      })
      await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
      expect(connectSpy).toHaveBeenCalledTimes(1)
      expect(disconnectSpy).not.toHaveBeenCalled()

      // Mobile aura-only controls: tapping the aura mutes the mic, X closes the assistant
      const auraButton = screen.getByRole('button', { name: 'Silenciar micrófono del asistente' })
      expect(auraButton).toHaveAttribute('aria-pressed', 'true')
      await act(async () => auraButton.click())
      expect(setMicSpy).toHaveBeenCalledWith(false)
      expect(
        screen.getByRole('button', { name: 'Activar micrófono del asistente' }),
      ).toHaveAttribute('aria-pressed', 'false')
      expect(screen.getByTestId('voice-aura')).toHaveAttribute('data-state', 'idle')

      act(() => screen.getByRole('button', { name: 'Cerrar asistente' }).click())
      expect(onOpenChange).toHaveBeenCalledWith(false)
    } finally {
      connectSpy.mockRestore()
      micSpy.mockRestore()
      setMicSpy.mockRestore()
      disconnectSpy.mockRestore()
    }
  })

  it('auto-closes in live mode after user says "No, eso sería todo." once goodbye finishes speaking', async () => {
    let capturedCallbacks: LiveKitSessionCallbacks | null = null
    const onOpenChange = vi.fn()
    const connectSpy = vi
      .spyOn(LiveKitAssistantSession.prototype, 'connect')
      .mockImplementation(async function (this: LiveKitAssistantSession) {
        capturedCallbacks = (this as unknown as { callbacks: LiveKitSessionCallbacks }).callbacks
        capturedCallbacks.onStatusChange('listening')
      })
    const micSpy = vi.spyOn(LiveKitAssistantSession.prototype, 'isMicEnabled').mockReturnValue(true)
    const disconnectSpy = vi
      .spyOn(LiveKitAssistantSession.prototype, 'disconnect')
      .mockResolvedValue()

    try {
      const router = createRouter({
        routeTree,
        history: createMemoryHistory({
          initialEntries: ['/confirmacion?tramite=credito_libre_inversion&ref=CRD-9477'],
        }),
      })
      render(
        <RouterProvider
          router={router}
          InnerWrap={({ children }) => (
            <>
              {children}
              <AssistantPanel
                open
                onOpenChange={onOpenChange}
                tokenUrl="http://localhost:8787/token"
              />
            </>
          )}
        />,
      )

      await waitFor(() => expect(capturedCallbacks).not.toBeNull())

      // User says "No, eso sería todo." without the LLM calling cerrar_asistente()
      act(() => {
        capturedCallbacks!.onTranscript({
          segmentId: 'seg-farewell',
          role: 'user',
          text: 'No, eso sería todo.',
          isFinal: true,
        })
        capturedCallbacks!.onStatusChange('speaking')
      })
      expect(onOpenChange).not.toHaveBeenCalled()

      // Assistant finishes speaking its goodbye -> panel closes cleanly
      act(() => {
        capturedCallbacks!.onStatusChange('listening')
      })
      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false), { timeout: 2000 })
    } finally {
      connectSpy.mockRestore()
      micSpy.mockRestore()
      disconnectSpy.mockRestore()
    }
  })
})
