import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  ArrowRight,
  HelpCircle,
  MessageSquareHeart,
  Mic,
  MicOff,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SpotlightOverlay } from '@/components/assistant/SpotlightOverlay'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type {
  AssistantConnectionStatus,
  ChatMessage,
  GuideStepPayload,
  OutsideActionPayload,
  StepCompletedPayload,
} from '@/lib/guide-protocol'
import { LiveKitAssistantSession } from '@/lib/livekit-session'
import {
  buildGuideStep,
  buildSimplerExplanation,
  GUIDE_CATALOG,
  getGuideByProduct,
  respondInLocalDemo,
  speakInBrowser,
} from '@/lib/local-demo'
import { cn } from '@/lib/utils'

interface AssistantPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tokenUrl?: string
}

function makeMessage(role: 'assistant' | 'user', text: string, id?: string): ChatMessage {
  return {
    id: id ?? `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    role,
    text,
    timestamp: Date.now(),
  }
}

const WELCOME_MESSAGE =
  'Hola, soy tu asistente de Banco Puente. Dime en qué te ayudo hoy o elige un trámite. También puedes escribirme abajo.'

const STATUS_LABELS: Record<AssistantConnectionStatus, string> = {
  idle: 'Listo para conectar',
  demo: 'Modo demo local · Guías activas',
  connecting: 'Conectando sala de voz...',
  listening: 'En vivo · Escuchando',
  speaking: 'En vivo · Hablando',
  error: 'Sin conexión de voz',
}

export function AssistantPanel({ open, onOpenChange, tokenUrl }: AssistantPanelProps) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const pathnameRef = useRef(pathname)
  pathnameRef.current = pathname

  const resolvedTokenUrl = (tokenUrl ?? import.meta.env.VITE_TOKEN_URL ?? '').trim()
  const isLiveMode = Boolean(resolvedTokenUrl)

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    isLiveMode ? [] : [makeMessage('assistant', WELCOME_MESSAGE)],
  )
  const [activeStep, setActiveStep] = useState<GuideStepPayload | null>(null)
  const [draft, setDraft] = useState('')
  const [voiceReadout, setVoiceReadout] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [status, setStatus] = useState<AssistantConnectionStatus>(isLiveMode ? 'idle' : 'demo')
  const [statusDetail, setStatusDetail] = useState<string | null>(null)
  const [micEnabled, setMicEnabled] = useState(false)
  const [connectAttempt, setConnectAttempt] = useState(0)

  const sessionRef = useRef<LiveKitAssistantSession | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const onOpenChangeRef = useRef(onOpenChange)
  onOpenChangeRef.current = onOpenChange
  const statusRef = useRef<AssistantConnectionStatus>(status)
  const pendingCloseRef = useRef(false)
  const closeTimerRef = useRef<number | null>(null)

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    pendingCloseRef.current = false
  }, [])

  const schedulePanelClose = useCallback(
    (delayMs: number) => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
      }
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null
        pendingCloseRef.current = false
        setActiveStep(null)
        onOpenChangeRef.current(false)
      }, delayMs)
    },
    [],
  )

  const pushAssistantMessage = useCallback(
    (text: string) => {
      setMessages((prev) => [...prev, makeMessage('assistant', text)])
      setAnnouncement(text)
      if (!isLiveMode && voiceReadout) speakInBrowser(text)
    },
    [isLiveMode, voiceReadout],
  )

  const upsertTranscriptMessage = useCallback(
    (entry: { segmentId: string; role: 'assistant' | 'user'; text: string }) => {
      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === entry.segmentId)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = { ...prev[idx]!, text: entry.text }
          return next
        }
        return [...prev, makeMessage(entry.role, entry.text, entry.segmentId)]
      })
      if (entry.role === 'assistant') {
        setAnnouncement(entry.text)
      }
    },
    [],
  )

  // Connect to LiveKit when panel opens in live mode; disconnect cleanly on close to avoid idle rooms.
  useEffect(() => {
    clearCloseTimer()
    if (!isLiveMode || !open) {
      if (sessionRef.current) {
        void sessionRef.current.disconnect()
        sessionRef.current = null
      }
      setMicEnabled(false)
      if (isLiveMode) {
        statusRef.current = 'idle'
        setStatus('idle')
        setStatusDetail(null)
      }
      return
    }

    let cancelled = false
    const session = new LiveKitAssistantSession(resolvedTokenUrl, {
      onStatusChange: (nextStatus, detail) => {
        if (cancelled) return
        const prevStatus = statusRef.current
        statusRef.current = nextStatus
        setStatus(nextStatus)
        if (detail !== undefined) setStatusDetail(detail)
        if (nextStatus === 'listening' || nextStatus === 'speaking') {
          setMicEnabled(session.isMicEnabled())
        }
        // Close right after the farewell finishes speaking so audio is never cut mid-sentence.
        if (pendingCloseRef.current && prevStatus === 'speaking' && nextStatus === 'listening') {
          schedulePanelClose(600)
        }
      },
      onTranscript: (entry) => {
        if (!cancelled) upsertTranscriptMessage(entry)
      },
      onGuideStep: (step) => {
        if (cancelled) return 'no_encontrado'
        setActiveStep(step)
        setAnnouncement(`Paso ${step.paso} de ${step.total_pasos}: ${step.texto}`)
        if (pathnameRef.current !== step.pagina) return 'otra_pagina'
        const target = document.querySelector(`[data-guia="${step.elemento}"]`)
        return target ? 'ok' : 'no_encontrado'
      },
      onNavigate: (ruta) => {
        if (!cancelled) void navigate({ to: ruta })
      },
      onCloseAssistant: () => {
        if (cancelled) return
        setActiveStep(null)
        pendingCloseRef.current = true
        setAnnouncement('Cerrando el asistente. Gracias por usar Banco Puente.')
        schedulePanelClose(4500)
      },
    })

    sessionRef.current = session
    setStatusDetail(null)

    session.connect().catch((err: unknown) => {
      if (cancelled) return
      const msg = err instanceof Error ? err.message : 'Error al conectar con el asistente de voz.'
      statusRef.current = 'error'
      setStatus('error')
      setStatusDetail(msg)
    })

    return () => {
      cancelled = true
      clearCloseTimer()
      sessionRef.current = null
      void session.disconnect()
    }
  }, [
    isLiveMode,
    open,
    resolvedTokenUrl,
    connectAttempt,
    navigate,
    upsertTranscriptMessage,
    clearCloseTimer,
    schedulePanelClose,
  ])

  useEffect(() => {
    if (typeof chatEndRef.current?.scrollIntoView === 'function') {
      chatEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' })
    }
  }, [messages])

  const startGuideProcess = useCallback(
    (producto: string) => {
      const guide = getGuideByProduct(producto)
      if (!guide) return

      if (isLiveMode) {
        const prompt = `Quiero ayuda paso a paso para ${guide.nombre}`
        setMessages((prev) => [...prev, makeMessage('user', prompt)])
        void sessionRef.current?.sendChat(prompt)
        return
      }

      const firstStep = buildGuideStep(producto, 1)
      if (!firstStep) return
      setActiveStep(firstStep)
      pushAssistantMessage(
        `Vamos con ${guide.nombre}. Paso 1 de ${firstStep.total_pasos}: ${firstStep.texto}`,
      )
    },
    [isLiveMode, pushAssistantMessage],
  )

  const handleStepCompleted = useCallback(
    (payload: StepCompletedPayload) => {
      // Strictly transmits { proceso, paso } — never inspects or forwards typed input values.
      if (isLiveMode) {
        setActiveStep((current) =>
          current && current.proceso === payload.proceso && payload.paso >= current.total_pasos
            ? null
            : current,
        )
        void sessionRef.current?.notifyStepCompleted(payload)
        return
      }

      const nextStep = buildGuideStep(payload.proceso, payload.paso + 1)
      if (nextStep) {
        setActiveStep(nextStep)
        pushAssistantMessage(
          `¡Muy bien! Paso ${nextStep.paso} de ${nextStep.total_pasos}: ${nextStep.texto}`,
        )
      } else {
        const guide = getGuideByProduct(payload.proceso)
        setActiveStep(null)
        pushAssistantMessage(
          `¡Excelente! Terminaste todos los pasos de ${guide?.nombre ?? 'este trámite'}. ¿Necesitas ayuda con algo más?`,
        )
      }
    },
    [isLiveMode, pushAssistantMessage],
  )

  const handleOutsideAction = useCallback(
    (payload: OutsideActionPayload) => {
      if (isLiveMode) {
        void sessionRef.current?.notifyOutsideAction(payload)
        return
      }

      const current = buildGuideStep(payload.proceso, payload.paso)
      if (!current) return
      pushAssistantMessage(
        `Casi, toca el cuadro con borde amarillo que está brillando: ${current.texto}`,
      )
    },
    [isLiveMode, pushAssistantMessage],
  )

  function handleSendMessage(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return

    setDraft('')
    setMessages((prev) => [...prev, makeMessage('user', trimmed)])

    if (isLiveMode) {
      void sessionRef.current?.sendChat(trimmed)
      return
    }

    const result = respondInLocalDemo(trimmed, activeStep)
    if (result.step !== undefined) {
      setActiveStep(result.step)
    }
    pushAssistantMessage(result.reply)
    if (result.closePanel) {
      schedulePanelClose(900)
    }
  }

  function handleRepeatStep() {
    if (!activeStep) return
    if (isLiveMode) {
      void sessionRef.current?.notifyStepHelp({
        tipo: 'repetir',
        proceso: activeStep.proceso,
        paso: activeStep.paso,
      })
      return
    }
    const text = `Te repito el paso ${activeStep.paso}: ${activeStep.texto}`
    pushAssistantMessage(text)
    speakInBrowser(activeStep.texto)
  }

  function handleSimplerStep() {
    if (!activeStep) return
    if (isLiveMode) {
      void sessionRef.current?.notifyStepHelp({
        tipo: 'mas_facil',
        proceso: activeStep.proceso,
        paso: activeStep.paso,
      })
      return
    }
    const text = buildSimplerExplanation(activeStep)
    pushAssistantMessage(text)
    if (voiceReadout) speakInBrowser(text)
  }

  async function handleSpeakButton() {
    if (!isLiveMode) {
      pushAssistantMessage(
        'Estás en el modo simulador local (VITE_TOKEN_URL vacío). Configura web/.env.local con tu servidor de token local para hablar en vivo por voz.',
      )
      return
    }

    if (status === 'error') {
      setConnectAttempt((n) => n + 1)
      return
    }

    const session = sessionRef.current
    if (!session) return
    const nextState = await session.setMicEnabled(!micEnabled)
    setMicEnabled(nextState)
  }

  const wrongPage = Boolean(activeStep && pathname !== activeStep.pagina)
  const progressPercent = activeStep
    ? Math.round((activeStep.paso / activeStep.total_pasos) * 100)
    : 0

  return (
    <>
      <SpotlightOverlay
        step={open ? activeStep : null}
        currentPathname={pathname}
        onStepCompleted={handleStepCompleted}
        onOutsideAction={handleOutsideAction}
      />

      {/* Screen-reader polite live region for step changes and assistant guidance */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {!open ? (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Abrir Asistente Puente: ¿Te ayudo?"
          className="fixed right-5 bottom-5 z-40 inline-flex min-h-14 cursor-pointer items-center gap-2.5 rounded-full bg-primary px-6 py-3.5 text-base font-bold text-white shadow-2xl ring-4 ring-primary/20 transition-transform hover:scale-[1.03] hover:bg-[#4338ca] focus-visible:ring-4 focus-visible:ring-cyan-accent"
        >
          <span className="relative flex h-3 w-3" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-accent opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-cyan-accent" />
          </span>
          <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
          ¿Te ayudo?
        </button>
      ) : (
        <aside
          aria-label="Asistente Puente"
          className={cn(
            'fixed right-0 bottom-0 left-0 z-40 flex h-[44svh] flex-col border-t-2 border-border bg-background shadow-2xl',
            'rounded-t-3xl lg:top-0 lg:left-auto lg:h-[100dvh] lg:w-[34vw] lg:min-w-[360px] lg:max-w-[460px] lg:rounded-none lg:border-t-0 lg:border-l',
          )}
        >
          {/* Panel header */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary px-4 py-3 text-white lg:px-5 lg:py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold leading-tight text-white">Asistente Puente</h2>
                <p className="text-xs text-cyan-accent" role="status" aria-live="polite">
                  {STATUS_LABELS[status]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {!isLiveMode ? (
                <button
                  type="button"
                  onClick={() => setVoiceReadout((v) => !v)}
                  aria-label={
                    voiceReadout ? 'Silenciar lectura en voz alta' : 'Activar lectura en voz alta'
                  }
                  aria-pressed={voiceReadout}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-200 hover:bg-white/10 hover:text-white"
                >
                  {voiceReadout ? (
                    <Volume2 className="h-4 w-4 text-cyan-accent" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Cerrar panel del asistente"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-200 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {statusDetail ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 border-b border-border bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 lg:px-5"
            >
              <span>{statusDetail}</span>
              {status === 'error' ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setConnectAttempt((n) => n + 1)}
                  className="min-h-8 px-2.5 py-1 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reintentar
                </Button>
              ) : null}
            </div>
          ) : null}

          {/* Active step card OR quick-start process launcher */}
          <div
            role="region"
            aria-label="Paso actual"
            aria-live="polite"
            className="border-b border-border bg-card/80 px-4 py-3.5 lg:px-5"
          >
            {activeStep ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                    Paso {activeStep.paso} de {activeStep.total_pasos}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveStep(null)}
                    className="cursor-pointer text-xs font-semibold text-text-secondary underline underline-offset-2 hover:text-secondary"
                  >
                    Salir de la guía
                  </button>
                </div>

                <div
                  aria-hidden="true"
                  className="h-1.5 w-full overflow-hidden rounded-full bg-border"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <p className="text-base font-semibold leading-snug text-secondary">
                  {activeStep.texto}
                </p>

                {wrongPage ? (
                  <Button
                    size="sm"
                    onClick={() => void navigate({ to: activeStep.pagina })}
                    className="w-full rounded-full"
                  >
                    Ir a esta página ({activeStep.pagina})
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={handleRepeatStep}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Repetir
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleSimplerStep}>
                    <HelpCircle className="h-4 w-4" aria-hidden="true" />
                    Más fácil
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                  Guías paso a paso
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {GUIDE_CATALOG.map((guide) => (
                    <button
                      key={guide.producto}
                      type="button"
                      onClick={() => startGuideProcess(guide.producto)}
                      className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold text-secondary shadow-xs transition-colors hover:border-primary hover:bg-primary/5 hover:text-primary"
                    >
                      {guide.nombre}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live transcript chat */}
          <div
            role="log"
            aria-live="polite"
            aria-label="Transcripción de la conversación"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4 lg:px-5"
          >
            {messages.length === 0 && isLiveMode ? (
              <p className="text-center text-sm text-text-secondary">
                {status === 'connecting'
                  ? 'Conectando con Asistente Puente...'
                  : 'Habla por micrófono o escribe tu mensaje abajo. Aquí verás la transcripción en vivo.'}
              </p>
            ) : null}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col',
                  msg.role === 'user' ? 'items-end' : 'items-start',
                )}
              >
                <span className="mb-1 text-[11px] font-semibold text-text-secondary">
                  {msg.role === 'user' ? 'Tú' : 'Asistente Puente'}
                </span>
                <div
                  className={cn(
                    'max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs',
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-primary text-white'
                      : 'rounded-bl-sm border border-border bg-card text-secondary',
                  )}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Voice + text input dock */}
          <div className="space-y-2.5 border-t border-border bg-background px-4 py-3 lg:px-5 lg:py-4">
            <Button
              type="button"
              size="lg"
              variant={isLiveMode && micEnabled ? 'secondary' : 'default'}
              disabled={status === 'connecting'}
              onClick={() => void handleSpeakButton()}
              aria-pressed={micEnabled}
              className="w-full rounded-full"
            >
              {isLiveMode && micEnabled ? (
                <>
                  <MicOff className="h-5 w-5 text-cyan-accent" aria-hidden="true" />
                  Silenciar micrófono
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  {status === 'connecting' ? 'Conectando...' : 'Hablar por voz'}
                </>
              )}
            </Button>

            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <label htmlFor="asistente-mensaje" className="sr-only">
                Escribir mensaje al asistente
              </label>
              <Input
                id="asistente-mensaje"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Escribir mensaje..."
                autoComplete="off"
              />
              <Button
                type="submit"
                variant="secondary"
                aria-label="Enviar mensaje"
                className="shrink-0 px-3.5"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </Button>
            </form>
          </div>
        </aside>
      )}
    </>
  )
}
