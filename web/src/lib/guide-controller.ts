import {
  type GuideStepPayload,
  type OutsideActionPayload,
  type StepCompletedPayload,
  toOutsideActionPayload,
  toStepCompletedPayload,
} from '@/lib/guide-protocol'

export interface StepWatcherCallbacks {
  onCompleted: (payload: StepCompletedPayload) => void
  onOutsideAction: (payload: OutsideActionPayload) => void
}

const OUTSIDE_DEBOUNCE_MS = 1200

export function isValidTextInput(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return el.value.trim().length > 0 && el.checkValidity()
  }
  return false
}

function isFileUploaded(el: HTMLElement): boolean {
  if (el instanceof HTMLInputElement && el.type === 'file') {
    return Boolean((el.files && el.files.length > 0) || el.dataset.guiaArchivoCargado === 'true')
  }
  return false
}

/**
 * Resolves the safe interaction zone for an element so clicking its label, custom Select listbox,
 * or simulated upload helper does not falsely trigger `accion_fuera`.
 */
function getSafeTargetScope(el: HTMLElement): HTMLElement {
  const selectWrapper = el.closest<HTMLElement>('[data-slot="select"]')
  if (selectWrapper) return selectWrapper
  if (el instanceof HTMLInputElement && el.type === 'file') {
    const fieldWrapper = el.closest<HTMLElement>('[data-slot="field"]')
    if (fieldWrapper) return fieldWrapper
  }
  return el
}

/**
 * Attaches action completion and outside-click listeners for a guided step.
 * Never reads or forwards the user's typed values — only reports completion status.
 */
export function attachStepWatchers(
  el: HTMLElement,
  step: GuideStepPayload,
  callbacks: StepWatcherCallbacks,
): () => void {
  let done = false
  let lastOutsideAt = 0
  const cleanups: Array<() => void> = []

  const complete = () => {
    if (done) return
    done = true
    cleanup()
    callbacks.onCompleted(toStepCompletedPayload(step))
  }

  if (step.accion === 'clic') {
    const onClick = () => complete()
    el.addEventListener('click', onClick, { once: true })
    cleanups.push(() => el.removeEventListener('click', onClick))
  } else if (step.accion === 'escribir') {
    const checkAndComplete = () => {
      if (isValidTextInput(el)) complete()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        // Prevent premature form submission so Enter smoothly advances to the next guided field.
        event.preventDefault()
        checkAndComplete()
      }
    }
    el.addEventListener('blur', checkAndComplete)
    el.addEventListener('keydown', onKeyDown)
    cleanups.push(() => {
      el.removeEventListener('blur', checkAndComplete)
      el.removeEventListener('keydown', onKeyDown)
    })
  } else if (step.accion === 'elegir') {
    const onChange = () => complete()
    el.addEventListener('change', onChange, { once: true })
    cleanups.push(() => el.removeEventListener('change', onChange))
  } else if (step.accion === 'subir') {
    const onChange = () => {
      if (isFileUploaded(el)) complete()
    }
    el.addEventListener('change', onChange)
    cleanups.push(() => el.removeEventListener('change', onChange))
  }

  const bankZone = document.getElementById('banco-zona')
  if (bankZone) {
    const safeScope = getSafeTargetScope(el)
    const onZoneClick = (event: MouseEvent) => {
      if (done) return
      const target = event.target as Node | null
      if (!target) return
      if (safeScope.contains(target)) return
      if (target instanceof Element && target.closest('[data-testid="spotlight-callout"]')) return
      if (el.id && target instanceof HTMLLabelElement && target.htmlFor === el.id) return

      const now = Date.now()
      if (now - lastOutsideAt < OUTSIDE_DEBOUNCE_MS) return
      lastOutsideAt = now
      callbacks.onOutsideAction(toOutsideActionPayload(step))
    }
    bankZone.addEventListener('click', onZoneClick, true)
    cleanups.push(() => bankZone.removeEventListener('click', onZoneClick, true))
  }

  function cleanup() {
    while (cleanups.length > 0) {
      cleanups.pop()?.()
    }
  }

  return cleanup
}
