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
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { SpotlightOverlay } from '@/components/assistant/SpotlightOverlay'
import { VoiceAura, type VoiceAuraState } from '@/components/assistant/VoiceAura'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type {
  AssistantConnectionStatus,
  ChatMessage,
  GuideStepPayload,
  OutsideActionPayload,
  StepCompletedPayload,
} from '@/lib/guide-protocol'
import type { LiveKitAssistantSession } from '@/lib/livekit-session'
import {
  buildGuideStep,
  buildSimplerExplanation,
  getGuideByProduct,
  isFarewellMessage,
  respondInLocalDemo,
  speakInBrowser,
} from '@/lib/local-demo'
import { cn } from '@/lib/utils'

interface AssistantPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tokenUrl?: string
}

const makeMessage = (role: 'assistant' | 'user', text: string, id?: string): ChatMessage => {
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
  user_speaking: 'En vivo · Te escucho',
  thinking: 'En vivo · Pensando...',
  speaking: 'En vivo · Hablando',
  error: 'Sin conexión de voz',
}

interface BrowserSpeechRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

const createBrowserSpeechRecognition = (): BrowserSpeechRecognition | null => {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition
  }
  const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition
  return Ctor ? new Ctor() : null
}

export const AssistantPanel = ({ open, onOpenChange, tokenUrl }: AssistantPanelProps) => {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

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
  const [liveUserSpeech, setLiveUserSpeech] = useState('')
  const [connectAttempt, setConnectAttempt] = useState(0)

  const sessionRef = useRef<LiveKitAssistantSession | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const statusRef = useRef<AssistantConnectionStatus>(status)
  const finishedGuideRef = useRef(false)
  const pendingCloseRef = useRef(false)
  const closeTimerRef = useRef<number | null>(null)

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    pendingCloseRef.current = false
  }

  const schedulePanelClose = (delayMs: number) => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      pendingCloseRef.current = false
      finishedGuideRef.current = false
      setActiveStep(null)
      if (isLiveMode) setMessages([])
      onOpenChange(false)
    }, delayMs)
  }

  const armAutoCloseAfterGoodbye = () => {
    setActiveStep(null)
    pendingCloseRef.current = true
    setAnnouncement('Cerrando el asistente. Gracias por usar Banco Puente.')
    schedulePanelClose(5500)
  }

  const pushAssistantMessage = useCallback(
    (text: string) => {
      setMessages((prev) => [...prev, makeMessage('assistant', text)])
      setAnnouncement(text)
      if (!isLiveMode && voiceReadout) speakInBrowser(text)
    },
    [isLiveMode, voiceReadout],
  )

  // Effect Events: LiveKit callbacks always read the latest render values without reconnecting the session.
  const onTranscript = useEffectEvent(
    (entry: { segmentId: string; role: 'assistant' | 'user'; text: string; isFinal: boolean }) => {
      if (entry.role === 'user') {
        if (!entry.isFinal) {
          setLiveUserSpeech(entry.text)
          return
        }
        setLiveUserSpeech('')
        // Deterministic auto-close fallback in case the voice model says goodbye without calling cerrar_asistente().
        const allowShortNo = finishedGuideRef.current || pathname === '/confirmacion'
        if (!activeStep && isFarewellMessage(entry.text, allowShortNo)) {
          armAutoCloseAfterGoodbye()
        }
      } else {
        setLiveUserSpeech('')
        if (entry.isFinal && pendingCloseRef.current && statusRef.current !== 'speaking') {
          schedulePanelClose(1000)
        }
      }

      setMessages((prev) => {
        const idx = prev.findIndex((m) => m.id === entry.segmentId)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = { ...prev[idx]!, text: entry.text }
          return next
        }
        return [...prev, makeMessage(entry.role, entry.text, entry.segmentId)]
      })
      if (entry.role === 'assistant' && entry.isFinal) {
        setAnnouncement(entry.text)
      }
    },
  )

  const onGuideStep = useEffectEvent((step: GuideStepPayload) => {
    finishedGuideRef.current = false
    setActiveStep(step)
    setAnnouncement(`Paso ${step.paso} de ${step.total_pasos}: ${step.texto}`)
    if (pathname !== step.pagina) return 'otra_pagina' as const
    const target = document.querySelector(`[data-guia="${step.elemento}"]`)
    return target ? ('ok' as const) : ('no_encontrado' as const)
  })

  const onFarewellSpoken = useEffectEvent(() => schedulePanelClose(600))
  const onCloseAssistant = useEffectEvent(() => armAutoCloseAfterGoodbye())
  const onNavigate = useEffectEvent((ruta: string) => void navigate({ to: ruta }))
  const resetCloseTimer = useEffectEvent(() => clearCloseTimer())

  // Connect to LiveKit when panel opens in live mode; disconnect cleanly on close to avoid idle rooms.
  useEffect(() => {
    resetCloseTimer()
    if (!isLiveMode || !open) {
      if (sessionRef.current) {
        void sessionRef.current.disconnect()
        sessionRef.current = null
      }
      setMicEnabled(false)
      setLiveUserSpeech('')
      if (isLiveMode) {
        statusRef.current = 'idle'
        setStatus('idle')
        setStatusDetail(null)
      }
      return
    }

    let cancelled = false
    let activeSession: LiveKitAssistantSession | null = null
    setStatusDetail(null)
    statusRef.current = 'connecting'
    setStatus('connecting')

    void import('@/lib/livekit-session')
      .then(({ LiveKitAssistantSession }) => {
        if (cancelled) return
        const session = new LiveKitAssistantSession(resolvedTokenUrl, {
          onStatusChange: (nextStatus, detail) => {
            if (cancelled) return
            const prevStatus = statusRef.current
            statusRef.current = nextStatus
            setStatus(nextStatus)
            if (detail !== undefined) setStatusDetail(detail)
            if (
              nextStatus === 'listening' ||
              nextStatus === 'user_speaking' ||
              nextStatus === 'thinking' ||
              nextStatus === 'speaking'
            ) {
              setMicEnabled(session.isMicEnabled())
            }
            if (nextStatus === 'speaking' || nextStatus === 'thinking') {
              setLiveUserSpeech('')
            }
            // Close right after the farewell finishes speaking so audio is never cut mid-sentence.
            if (pendingCloseRef.current && prevStatus === 'speaking' && nextStatus !== 'speaking') {
              onFarewellSpoken()
            }
          },
          onTranscript: (entry) => {
            if (!cancelled) onTranscript(entry)
          },
          onGuideStep: (step) => (cancelled ? 'no_encontrado' : onGuideStep(step)),
          onNavigate: (ruta) => {
            if (!cancelled) onNavigate(ruta)
          },
          onCloseAssistant: () => {
            if (!cancelled) onCloseAssistant()
          },
        })

        activeSession = session
        sessionRef.current = session
        return session.connect()
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const msg =
          err instanceof Error ? err.message : 'Error al conectar con el asistente de voz.'
        statusRef.current = 'error'
        setStatus('error')
        setStatusDetail(msg)
      })

    return () => {
      cancelled = true
      resetCloseTimer()
      sessionRef.current = null
      if (activeSession) void activeSession.disconnect()
    }
  }, [isLiveMode, open, resolvedTokenUrl, connectAttempt])

  useEffect(() => {
    if (typeof chatEndRef.current?.scrollIntoView === 'function') {
      chatEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' })
    }
  }, [messages])

  // Show live word-by-word user speech preview in supported browsers while LiveKit mic is open.
  // Never sends audio or text anywhere; stops automatically whenever the assistant is speaking.
  const canPreviewUserSpeech =
    isLiveMode &&
    open &&
    micEnabled &&
    status !== 'speaking' &&
    status !== 'connecting' &&
    status !== 'error' &&
    status !== 'idle'

  useEffect(() => {
    if (!canPreviewUserSpeech) {
      if (!micEnabled || status === 'speaking') setLiveUserSpeech('')
      return
    }

    const recognition = createBrowserSpeechRecognition()
    if (!recognition) return

    let stopped = false
    recognition.lang = 'es-CO'
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      if (stopped) return
      let latest = ''
      for (let i = event.results.length - 1; i >= 0; i -= 1) {
        const res = event.results[i]
        const transcript = res?.[0]?.transcript?.trim() ?? ''
        if (transcript) {
          latest = transcript
          break
        }
      }
      if (latest) setLiveUserSpeech(latest)
    }

    recognition.onerror = () => {
      // Silently rely on LiveKit transcription if browser preview is unavailable.
    }

    recognition.onend = () => {
      if (!stopped) {
        try {
          recognition.start()
        } catch {
          // Ignore restart race if mic state changed simultaneously.
        }
      }
    }

    try {
      recognition.start()
    } catch {
      return
    }

    return () => {
      stopped = true
      try {
        recognition.stop()
      } catch {
        // Ignore stop errors on unmount.
      }
    }
  }, [canPreviewUserSpeech, micEnabled, status])

  const handleStepCompleted = useCallback(
    (payload: StepCompletedPayload) => {
      // Strictly transmits { proceso, paso } — never inspects or forwards typed input values.
      if (isLiveMode) {
        setActiveStep((current) => {
          if (current && current.proceso === payload.proceso && payload.paso >= current.total_pasos) {
            finishedGuideRef.current = true
            return null
          }
          return current
        })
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

  const handleSendMessage = () => {
    const trimmed = draft.trim()
    if (!trimmed) return

    setDraft('')
    setMessages((prev) => [...prev, makeMessage('user', trimmed)])

    if (isLiveMode) {
      const allowShortNo = finishedGuideRef.current || pathname === '/confirmacion'
      if (!activeStep && isFarewellMessage(trimmed, allowShortNo)) {
        armAutoCloseAfterGoodbye()
      }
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

  const handleRepeatStep = () => {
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

  const handleSimplerStep = () => {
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

  const handleSpeakButton = async () => {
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

  const isAgentSpeaking = status === 'speaking'
  const isUserSpeaking =
    isLiveMode && micEnabled && !isAgentSpeaking && (status === 'user_speaking' || Boolean(liveUserSpeech))
  const isBlueAmbient =
    isLiveMode &&
    micEnabled &&
    !isAgentSpeaking &&
    (status === 'listening' || status === 'thinking' || isUserSpeaking)
  const voiceGlowState = isAgentSpeaking
    ? 'speaking'
    : isUserSpeaking
      ? 'user_speaking'
      : isBlueAmbient
        ? status
        : 'idle'

  const auraState: VoiceAuraState = isAgentSpeaking
    ? 'speaking'
    : isUserSpeaking
      ? 'user'
      : isBlueAmbient
        ? 'listening'
        : 'idle'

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
            // Mobile live voice: only a floating aura in the corner (header, chat and dock hidden below).
            isLiveMode &&
              'max-lg:right-3 max-lg:bottom-3 max-lg:left-auto max-lg:h-auto max-lg:items-end max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none',
          )}
        >
          {/* Panel header */}
          <div
            className={cn(
              'flex items-center justify-between gap-2 border-b border-border bg-secondary px-4 py-3 text-white lg:px-5 lg:py-4',
              isLiveMode && 'max-lg:hidden',
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold leading-tight text-white">Asistente Puente</h2>
                <p
                  className={cn(
                    'text-xs font-medium transition-colors duration-300',
                    isAgentSpeaking
                      ? 'text-orange-300'
                      : isUserSpeaking
                        ? 'text-sky-300'
                        : 'text-cyan-accent',
                  )}
                  role="status"
                  aria-live="polite"
                >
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
              className="flex items-center justify-between gap-2 border-b border-border bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950 max-lg:mb-2 max-lg:max-w-[calc(100vw-1.5rem)] max-lg:rounded-xl max-lg:border lg:px-5"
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

          {/* Active step card (shown only while guiding a process) */}
          {activeStep ? (
            <div
              role="region"
              aria-label="Paso actual"
              aria-live="polite"
              className={cn(
                'border-b border-border bg-card/80 px-4 py-3.5 lg:px-5',
                isLiveMode && 'max-lg:hidden',
              )}
            >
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
            </div>
          ) : null}

          {/* Mobile: voice aura replaces the visible panel; in live mode it is the only visible control */}
          {isLiveMode ? (
            <div className="relative p-1 lg:hidden">
              <p className="sr-only" role="status" aria-live="polite">
                {STATUS_LABELS[status]}
              </p>
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={() => void handleSpeakButton()}
                aria-pressed={micEnabled}
                aria-label={micEnabled ? 'Silenciar micrófono del asistente' : 'Activar micrófono del asistente'}
                className="relative block cursor-pointer rounded-full bg-secondary/85 p-3 shadow-2xl backdrop-blur-sm disabled:cursor-wait"
              >
                <VoiceAura state={micEnabled ? auraState : 'idle'} className="h-28" />
                {!micEnabled ? (
                  <MicOff
                    aria-hidden="true"
                    className="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-slate-200"
                  />
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Cerrar asistente"
                className="absolute top-0 right-0 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-secondary text-white shadow-lg"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-secondary py-4 lg:hidden">
              <VoiceAura state={auraState} className="h-[min(100%,10rem)]" />
            </div>
          )}

          {/* Live transcript chat (visually hidden on mobile, still announced by screen readers) */}
          <div
            role="log"
            aria-live="polite"
            aria-label="Transcripción de la conversación"
            className="flex-1 space-y-3 overflow-y-auto px-5 py-4 max-lg:sr-only"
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

          {/* Voice + text input dock with ambient blue (user) / orange (assistant) glow */}
          <div
            data-testid="voice-dock"
            data-voice-state={voiceGlowState}
            className={cn(
              'relative isolate overflow-hidden border-t border-border bg-secondary px-4 pt-3.5 pb-4 text-white lg:px-5',
              isLiveMode && 'max-lg:hidden',
            )}
          >
            {/* Ambient bottom glow: blue while user listens/speaks, warm orange while assistant speaks */}
            <div
              aria-hidden="true"
              data-testid="voice-ambient-glow"
              className={cn(
                'pointer-events-none absolute -inset-x-6 -bottom-10 -z-10 h-32 rounded-full blur-2xl transition-all duration-500',
                isAgentSpeaking
                  ? 'bg-[radial-gradient(ellipse_at_bottom,rgba(249,115,22,0.72),rgba(251,146,60,0.28)_52%,transparent_76%)] opacity-100'
                  : isUserSpeaking
                    ? 'bg-[radial-gradient(ellipse_at_bottom,rgba(59,130,246,0.78),rgba(56,189,248,0.32)_52%,transparent_76%)] opacity-100'
                    : isBlueAmbient
                      ? 'bg-[radial-gradient(ellipse_at_bottom,rgba(59,130,246,0.42),rgba(6,182,212,0.16)_55%,transparent_78%)] opacity-90'
                      : 'opacity-0',
              )}
            />

            {/* Live voice status & interim user transcription strip */}
            {isLiveMode ? (
              <div
                aria-live="polite"
                className={cn(
                  'mb-2.5 flex min-h-9 items-center gap-2.5 rounded-2xl border px-3.5 py-2 text-sm transition-all duration-300',
                  isAgentSpeaking
                    ? 'border-orange-400/75 bg-orange-950/45 text-orange-100 shadow-[0_0_24px_-6px_rgba(249,115,22,0.65)]'
                    : isUserSpeaking
                      ? 'border-sky-400/80 bg-blue-950/55 text-sky-50 shadow-[0_0_24px_-6px_rgba(59,130,246,0.7)]'
                      : isBlueAmbient
                        ? 'border-sky-400/35 bg-white/5 text-sky-200'
                        : 'border-white/15 bg-white/5 text-slate-300',
                )}
              >
                {isAgentSpeaking || isUserSpeaking ? (
                  <span className="flex h-4 items-center gap-0.5 shrink-0" aria-hidden="true">
                    <span
                      className={cn(
                        'animate-voice-wave h-3 w-1 rounded-full',
                        isAgentSpeaking ? 'bg-orange-400' : 'bg-sky-400',
                      )}
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className={cn(
                        'animate-voice-wave h-4 w-1 rounded-full',
                        isAgentSpeaking ? 'bg-orange-300' : 'bg-sky-300',
                      )}
                      style={{ animationDelay: '160ms' }}
                    />
                    <span
                      className={cn(
                        'animate-voice-wave h-2.5 w-1 rounded-full',
                        isAgentSpeaking ? 'bg-orange-400' : 'bg-sky-400',
                      )}
                      style={{ animationDelay: '320ms' }}
                    />
                  </span>
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      status === 'thinking'
                        ? 'bg-sky-400'
                        : isBlueAmbient
                          ? 'bg-sky-400/80'
                          : 'bg-slate-400',
                    )}
                  />
                )}

                <p data-testid="voice-live-text" className="min-w-0 flex-1 truncate font-medium">
                  {isAgentSpeaking
                    ? 'Asistente Puente está hablando...'
                    : liveUserSpeech
                      ? liveUserSpeech
                      : status === 'user_speaking'
                        ? 'Escuchando tu voz...'
                        : status === 'thinking'
                          ? 'Pensando...'
                          : micEnabled
                            ? 'Escuchando... habla o escribe abajo'
                            : 'Micrófono en silencio'}
                </p>
              </div>
            ) : null}

            <form
              action={handleSendMessage}
              className={cn(
                'flex items-center gap-2 rounded-2xl border bg-[#162033] p-1.5 transition-all duration-300',
                isAgentSpeaking
                  ? 'border-orange-400/70 shadow-[0_0_22px_-6px_rgba(249,115,22,0.55)]'
                  : isUserSpeaking
                    ? 'border-sky-400/80 shadow-[0_0_22px_-6px_rgba(59,130,246,0.65)]'
                    : isBlueAmbient
                      ? 'border-sky-400/40'
                      : 'border-white/15',
              )}
            >
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={() => void handleSpeakButton()}
                aria-pressed={micEnabled}
                aria-label={
                  isLiveMode && micEnabled
                    ? 'Silenciar micrófono'
                    : status === 'connecting'
                      ? 'Conectando...'
                      : 'Hablar por voz'
                }
                title={isLiveMode && micEnabled ? 'Silenciar micrófono' : 'Hablar por voz'}
                className={cn(
                  'inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors disabled:opacity-50',
                  isLiveMode && micEnabled
                    ? isAgentSpeaking
                      ? 'bg-orange-500/20 text-orange-200 hover:bg-orange-500/30'
                      : 'bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                    : 'bg-primary text-white hover:bg-[#4338ca]',
                )}
              >
                {isLiveMode && micEnabled ? (
                  <>
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Silenciar</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {status === 'connecting' ? 'Conectando...' : 'Hablar'}
                    </span>
                  </>
                )}
              </button>

              <label htmlFor="asistente-mensaje" className="sr-only">
                Escribir mensaje al asistente
              </label>
              <Input
                id="asistente-mensaje"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  isAgentSpeaking
                    ? 'Puedes escribir si necesitas algo...'
                    : isLiveMode && micEnabled
                      ? 'Habla o escribe un mensaje...'
                      : 'Escribir mensaje...'
                }
                autoComplete="off"
                className="h-10 border-0 bg-transparent px-2 text-sm text-white shadow-none placeholder:text-slate-300 focus-visible:ring-0"
              />

              <Button
                type="submit"
                size="sm"
                aria-label="Enviar mensaje"
                className={cn(
                  'h-10 shrink-0 rounded-xl px-3.5 text-white',
                  isAgentSpeaking
                    ? 'bg-orange-500 hover:bg-orange-600'
                    : 'bg-primary hover:bg-[#4338ca]',
                )}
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
