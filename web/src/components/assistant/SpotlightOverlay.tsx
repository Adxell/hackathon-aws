import { ArrowRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { attachStepWatchers, isValidTextInput } from '@/lib/guide-controller'
import {
  type GuideStepPayload,
  type OutsideActionPayload,
  type StepCompletedPayload,
  toStepCompletedPayload,
} from '@/lib/guide-protocol'

interface Rect {
  top: number
  left: number
  width: number
  height: number
}

interface SpotlightOverlayProps {
  step: GuideStepPayload | null
  currentPathname: string
  onStepCompleted: (payload: StepCompletedPayload) => void
  onOutsideAction: (payload: OutsideActionPayload) => void
}

const PAD = 6

const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value))
}

/**
 * Dims only the left bank zone around the active `[data-guia]` target, keeping the highlighted
 * control 100% natively interactive and leaving the right assistant panel completely clear.
 */
export const SpotlightOverlay = ({
  step,
  currentPathname,
  onStepCompleted,
  onOutsideAction,
}: SpotlightOverlayProps) => {
  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [zoneRect, setZoneRect] = useState<Rect | null>(null)
  const [inputHint, setInputHint] = useState<string | null>(null)

  const onMatchingRoute = Boolean(step && currentPathname === step.pagina)

  useEffect(() => {
    setInputHint(null)
    if (!step || !onMatchingRoute) {
      setTargetRect(null)
      setZoneRect(null)
      return
    }

    let cleanupWatchers: (() => void) | null = null
    let resizeObserver: ResizeObserver | null = null
    let mutationObserver: MutationObserver | null = null
    let attachedEl: HTMLElement | null = null

    const updateRects = () => {
      const bankZone = document.getElementById('banco-zona')
      if (!attachedEl || !bankZone) return

      const rawTarget = attachedEl.getBoundingClientRect()
      const rawZone = bankZone.getBoundingClientRect()
      const vw = window.innerWidth
      const vh = window.innerHeight

      const zLeft = clamp(rawZone.left, 0, vw)
      const zTop = clamp(rawZone.top, 0, vh)
      const zRight = clamp(rawZone.right, 0, vw)
      const zBottom = clamp(rawZone.bottom, 0, vh)

      setZoneRect({
        left: zLeft,
        top: zTop,
        width: Math.max(0, zRight - zLeft),
        height: Math.max(0, zBottom - zTop),
      })

      setTargetRect({
        left: clamp(rawTarget.left - PAD, zLeft, zRight),
        top: clamp(rawTarget.top - PAD, zTop, zBottom),
        width: Math.max(0, rawTarget.width + PAD * 2),
        height: Math.max(0, rawTarget.height + PAD * 2),
      })
    }

    const bindElement = (el: HTMLElement) => {
      if (attachedEl === el) return
      attachedEl = el

      const reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' })
      }
      el.focus({ preventScroll: true })

      updateRects()

      cleanupWatchers = attachStepWatchers(el, step, {
        onCompleted: onStepCompleted,
        onOutsideAction,
      })

      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(updateRects)
        resizeObserver.observe(el)
        const bankZone = document.getElementById('banco-zona')
        if (bankZone) resizeObserver.observe(bankZone)
      }
    }

    const locate = () => {
      const el = document.querySelector<HTMLElement>(`[data-guia="${step.elemento}"]`)
      if (el) {
        bindElement(el)
        mutationObserver?.disconnect()
        mutationObserver = null
      }
    }

    locate()

    // Wait briefly if a multi-stage form (like /registro stage 2) mounts the element after click.
    if (!attachedEl && typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(locate)
      mutationObserver.observe(document.body, { childList: true, subtree: true })
    }

    window.addEventListener('scroll', updateRects, true)
    window.addEventListener('resize', updateRects)

    return () => {
      cleanupWatchers?.()
      resizeObserver?.disconnect()
      mutationObserver?.disconnect()
      window.removeEventListener('scroll', updateRects, true)
      window.removeEventListener('resize', updateRects)
    }
  }, [step, onMatchingRoute, onStepCompleted, onOutsideAction])

  if (!step || !onMatchingRoute || !targetRect || !zoneRect || targetRect.width === 0) {
    return null
  }

  const zRight = zoneRect.left + zoneRect.width
  const zBottom = zoneRect.top + zoneRect.height
  const tRight = Math.min(zRight, targetRect.left + targetRect.width)
  const tBottom = Math.min(zBottom, targetRect.top + targetRect.height)

  const calloutHeight = step.accion === 'escribir' ? 168 : 110
  const placeAbove = zBottom - tBottom < calloutHeight + 24 && targetRect.top - zoneRect.top > calloutHeight + 16
  const tooltipTop = placeAbove
    ? Math.max(zoneRect.top + 12, targetRect.top - calloutHeight)
    : Math.min(zBottom - calloutHeight, tBottom + 14)
  const tooltipLeft = clamp(targetRect.left, zoneRect.left + 12, Math.max(zoneRect.left + 12, zRight - 320))

  const handleContinueTypingStep = () => {
    if (!step) return
    const el = document.querySelector<HTMLElement>(`[data-guia="${step.elemento}"]`)
    if (el && isValidTextInput(el)) {
      setInputHint(null)
      onStepCompleted(toStepCompletedPayload(step))
      return
    }
    setInputHint('Primero escribe un dato en el cuadro resaltado.')
    el?.focus()
  }

  return (
    <div data-testid="spotlight-overlay" className="pointer-events-none fixed inset-0 z-[35]">
      {/* Four dim panels around the cutout keep the highlighted control natively clickable. */}
      <div
        aria-hidden="true"
        className="fixed bg-[#0F172A]/55 transition-all duration-150"
        style={{
          left: zoneRect.left,
          top: zoneRect.top,
          width: zoneRect.width,
          height: Math.max(0, targetRect.top - zoneRect.top),
        }}
      />
      <div
        aria-hidden="true"
        className="fixed bg-[#0F172A]/55 transition-all duration-150"
        style={{
          left: zoneRect.left,
          top: tBottom,
          width: zoneRect.width,
          height: Math.max(0, zBottom - tBottom),
        }}
      />
      <div
        aria-hidden="true"
        className="fixed bg-[#0F172A]/55 transition-all duration-150"
        style={{
          left: zoneRect.left,
          top: targetRect.top,
          width: Math.max(0, targetRect.left - zoneRect.left),
          height: Math.max(0, tBottom - targetRect.top),
        }}
      />
      <div
        aria-hidden="true"
        className="fixed bg-[#0F172A]/55 transition-all duration-150"
        style={{
          left: tRight,
          top: targetRect.top,
          width: Math.max(0, zRight - tRight),
          height: Math.max(0, tBottom - targetRect.top),
        }}
      />

      {/* High-contrast amber highlight ring */}
      <div
        aria-hidden="true"
        data-testid="spotlight-ring"
        className="spotlight-ring fixed rounded-xl transition-all duration-150"
        style={{
          left: targetRect.left,
          top: targetRect.top,
          width: tRight - targetRect.left,
          height: tBottom - targetRect.top,
        }}
      />

      {/* Callout bubble repeating the instruction next to the element */}
      <div
        data-testid="spotlight-callout"
        className="pointer-events-auto fixed max-w-[310px] rounded-2xl border-2 border-[#F59E0B] bg-secondary px-4 py-3 text-sm font-medium text-white shadow-2xl"
        style={{ left: tooltipLeft, top: tooltipTop }}
      >
        <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-accent">
          Paso {step.paso} de {step.total_pasos}
        </p>
        <p className="mt-1 leading-snug text-white">{step.texto}</p>
        {step.accion === 'escribir' ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onMouseDown={(event) => {
                // Prevent input blur from racing with the explicit continue click.
                event.preventDefault()
              }}
              onClick={handleContinueTypingStep}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#06B6D4] px-3.5 py-1.5 text-xs font-bold text-[#0F172A] shadow-sm transition-colors hover:bg-[#22d3ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {step.paso < step.total_pasos ? 'Listo, siguiente' : 'Listo, terminar'}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="text-[11px] text-slate-300">o presiona Enter</span>
          </div>
        ) : null}
        {inputHint ? (
          <p role="alert" className="mt-2 text-xs font-semibold text-amber-300">
            {inputHint}
          </p>
        ) : null}
      </div>
    </div>
  )
}
