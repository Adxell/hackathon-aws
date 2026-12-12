import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  ArrowRight,
  HelpCircle,
  MessageSquareHeart,
  Mic,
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
  ChatMessage,
  GuideStepPayload,
  OutsideActionPayload,
  StepCompletedPayload,
} from '@/lib/guide-protocol'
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
}

function makeMessage(role: 'assistant' | 'user', text: string): ChatMessage {
  return {
    id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    role,
    text,
    timestamp: Date.now(),
  }
}

const WELCOME_MESSAGE =
  'Hola, soy tu asistente de Banco Puente. Dime en qué te ayudo hoy o elige un trámite. También puedes escribirme abajo.'

export function AssistantPanel({ open, onOpenChange }: AssistantPanelProps) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    makeMessage('assistant', WELCOME_MESSAGE),
  ])
  const [activeStep, setActiveStep] = useState<GuideStepPayload | null>(null)
  const [draft, setDraft] = useState('')
  const [voiceReadout, setVoiceReadout] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [micNote, setMicNote] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const pushAssistantMessage = useCallback(
    (text: string) => {
      setMessages((prev) => [...prev, makeMessage('assistant', text)])
      setAnnouncement(text)
      if (voiceReadout) speakInBrowser(text)
    },
    [voiceReadout],
  )

  useEffect(() => {
    if (typeof chatEndRef.current?.scrollIntoView === 'function') {
      chatEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' })
    }
  }, [messages])

  const startGuideProcess = useCallback(
    (producto: string) => {
      const guide = getGuideByProduct(producto)
      const firstStep = buildGuideStep(producto, 1)
      if (!guide || !firstStep) return

      setActiveStep(firstStep)
      pushAssistantMessage(
        `Vamos con ${guide.nombre}. Paso 1 de ${firstStep.total_pasos}: ${firstStep.texto}`,
      )
    },
    [pushAssistantMessage],
  )

  const handleStepCompleted = useCallback(
    (payload: StepCompletedPayload) => {
      // Strictly uses { proceso, paso } — never receives or inspects any input value.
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
    [pushAssistantMessage],
  )

  const handleOutsideAction = useCallback(
    (payload: OutsideActionPayload) => {
      const current = buildGuideStep(payload.proceso, payload.paso)
      if (!current) return
      pushAssistantMessage(
        `Casi, toca el cuadro con borde amarillo que está brillando: ${current.texto}`,
      )
    },
    [pushAssistantMessage],
  )

  function handleSendMessage(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return

    setDraft('')
    setMessages((prev) => [...prev, makeMessage('user', trimmed)])

    const result = respondInLocalDemo(trimmed, activeStep)
    if (result.step !== undefined) {
      setActiveStep(result.step)
    }
    pushAssistantMessage(result.reply)
  }

  function handleRepeatStep() {
    if (!activeStep) return
    const text = `Te repito el paso ${activeStep.paso}: ${activeStep.texto}`
    pushAssistantMessage(text)
    speakInBrowser(activeStep.texto)
  }

  function handleSimplerStep() {
    if (!activeStep) return
    const text = buildSimplerExplanation(activeStep)
    pushAssistantMessage(text)
    if (voiceReadout) speakInBrowser(text)
  }

  function handleSpeakButton() {
    setMicNote(true)
    pushAssistantMessage(
      'Estás en el modo simulador local (sin sala de voz LiveKit conectada aún). Puedes probar cualquier guía tocando un trámite o escribiendo abajo; la voz en vivo se activa en el PR #6.',
    )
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
            'rounded-t-3xl lg:top-0 lg:left-auto lg:h-screen lg:w-[34vw] lg:min-w-[360px] lg:max-w-[460px] lg:rounded-none lg:border-t-0 lg:border-l',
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
                <p className="text-xs text-cyan-accent">Modo demo local · Guías activas</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVoiceReadout((v) => !v)}
                aria-label={voiceReadout ? 'Silenciar lectura en voz alta' : 'Activar lectura en voz alta'}
                aria-pressed={voiceReadout}
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-200 hover:bg-white/10 hover:text-white"
              >
                {voiceReadout ? (
                  <Volume2 className="h-4 w-4 text-cyan-accent" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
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
              onClick={handleSpeakButton}
              aria-pressed={micNote}
              className="w-full rounded-full"
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
              Hablar por voz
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
