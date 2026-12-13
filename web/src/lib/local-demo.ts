import guiasRaw from '../../../data/guias.json'
import type { GuideAction, GuideStepPayload } from '@/lib/guide-protocol'

export interface GuideCatalogItem {
  producto: string
  nombre: string
  descripcion_simple: string
  requisitos: string[]
  costo: string
  pasos: Array<{
    n: number
    pagina: string
    elemento: string
    accion: GuideAction
    texto: string
  }>
}

export const GUIDE_CATALOG = guiasRaw as GuideCatalogItem[]

export function getGuideByProduct(producto: string): GuideCatalogItem | undefined {
  return GUIDE_CATALOG.find((item) => item.producto === producto)
}

export function buildGuideStep(producto: string, stepNumber: number): GuideStepPayload | null {
  const guide = getGuideByProduct(producto)
  if (!guide) return null
  const step = guide.pasos.find((p) => p.n === stepNumber)
  if (!step) return null
  return {
    proceso: guide.producto,
    paso: step.n,
    total_pasos: guide.pasos.length,
    pagina: step.pagina,
    elemento: step.elemento,
    accion: step.accion,
    texto: step.texto,
  }
}

export interface LocalDemoReply {
  reply: string
  step?: GuideStepPayload | null
  closePanel?: boolean
}

const FAREWELL_PATTERN =
  /\b(no\s+gracias|nada\s+mas|ya\s+termine|eso\s+es\s+todo|eso\s+seria\s+todo|seria\s+todo|solo\s+eso|no\s+necesito|no\s+quiero\s+hacer|listo\s+gracias|adios|chao|hasta\s+luego|cerrar\s+(el\s+)?(chat|asistente))\b/

const SHORT_NO_PATTERN = /^(no|nop|nope|no\s+listo|ya\s+no|listo\s+no|gracias|muchas\s+gracias)$/

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!¡?¿;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function isFarewellMessage(text: string, allowShortNo = false): boolean {
  const norm = normalize(text)
  if (!norm || detectProduct(norm)) return false
  if (FAREWELL_PATTERN.test(norm)) return true
  return allowShortNo && SHORT_NO_PATTERN.test(norm)
}

function detectProduct(norm: string): string | null {
  if (norm.includes('certific') || norm.includes('paz y salvo') || norm.includes('extracto')) {
    return 'descargar_certificados'
  }
  if (norm.includes('tarjeta')) return 'tarjeta_credito'
  if (norm.includes('credito') || norm.includes('prestamo')) return 'credito_libre_inversion'
  if (norm.includes('abrir') || norm.includes('registr') || norm.includes('ahorro')) {
    return 'cuenta_ahorros'
  }
  if (norm.includes('sesion') || norm.includes('entrar') || norm.includes('ingres') || norm.includes('login')) {
    return 'iniciar_sesion'
  }
  return null
}

/**
 * Local demo intent handler reading directly from data/guias.json when VITE_TOKEN_URL is unset.
 * shortcut: keyword matching only, replaced by the real LiveKit + LLM voice agent in PR 5/6.
 */
export function respondInLocalDemo(
  userText: string,
  currentStep: GuideStepPayload | null,
): LocalDemoReply {
  const norm = normalize(userText)

  if (norm.includes('repet') && currentStep) {
    return { reply: `Claro, te repito el paso ${currentStep.paso}: ${currentStep.texto}` }
  }

  if ((norm.includes('facil') || norm.includes('no entend')) && currentStep) {
    return {
      reply: `Vamos despacio. Mira el cuadro con borde amarillo brillante en la página izquierda: ${currentStep.texto}`,
    }
  }

  if (!currentStep && isFarewellMessage(userText)) {
    return {
      reply: '¡Con mucho gusto! Cierro el asistente ahora. Si necesitas algo más, toca "¿Te ayudo?".',
      step: null,
      closePanel: true,
    }
  }

  const product = detectProduct(norm)
  if (product) {
    const guide = getGuideByProduct(product)!
    if (norm.includes('requisit') || norm.includes('documento') || norm.includes('necesit')) {
      const reqList = guide.requisitos.map((r) => `• ${r}`).join('\n')
      return {
        reply: `Para ${guide.nombre} necesitas:\n${reqList}\nCosto: ${guide.costo}.\n¿Quieres que te guíe paso a paso?`,
      }
    }

    const firstStep = buildGuideStep(product, 1)!
    return {
      reply: `Con gusto te guío para ${guide.nombre}. Empecemos con el paso 1: ${firstStep.texto}`,
      step: firstStep,
    }
  }

  const names = GUIDE_CATALOG.map((g) => g.nombre).join(', ')
  return {
    reply: `Puedo ayudarte paso a paso con: ${names}. Dime cuál quieres hacer o elige una opción rápida abajo.`,
  }
}

export function buildSimplerExplanation(step: GuideStepPayload): string {
  const verbByAction: Record<GuideAction, string> = {
    clic: 'Solo haz clic o pulsa Enter en el botón iluminado.',
    escribir: 'Toca dentro del cuadro iluminado, escribe con tu teclado y luego toca afuera o pulsa Enter.',
    elegir: 'Toca la lista iluminada y elige una opción del menú.',
    subir: 'Toca "Usar cédula de ejemplo" o sube un archivo dentro del recuadro iluminado.',
  }
  return `Más fácil: ${verbByAction[step.accion]} ${step.texto}`
}

export function speakInBrowser(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  try {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'es-CO'
    utterance.rate = 0.94
    window.speechSynthesis.speak(utterance)
  } catch {
    // Ignore speech synthesis errors in unsupported or muted environments.
  }
}
