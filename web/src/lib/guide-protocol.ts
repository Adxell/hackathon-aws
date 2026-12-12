export type GuideAction = 'clic' | 'escribir' | 'elegir' | 'subir'

export interface GuideStepPayload {
  proceso: string
  paso: number
  total_pasos: number
  pagina: string
  elemento: string
  accion: GuideAction
  texto: string
}

/** Privacy invariant: only process and step number ever leave the browser — never field values. */
export interface StepCompletedPayload {
  proceso: string
  paso: number
}

export interface OutsideActionPayload {
  proceso: string
  paso: number
}

export interface StepHelpPayload {
  tipo: 'repetir' | 'mas_facil'
  proceso: string
  paso: number
}

export interface ChatMessage {
  id: string
  role: 'assistant' | 'user'
  text: string
  timestamp: number
}

export type AssistantConnectionStatus =
  | 'idle'
  | 'demo'
  | 'connecting'
  | 'listening'
  | 'user_speaking'
  | 'thinking'
  | 'speaking'
  | 'error'

const ALLOWED_ACTIONS = new Set<string>(['clic', 'escribir', 'elegir', 'subir'])

export function parseGuideStepPayload(raw: unknown): GuideStepPayload | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Record<string, unknown>

  if (
    typeof data.proceso !== 'string' ||
    !data.proceso.trim() ||
    typeof data.paso !== 'number' ||
    !Number.isInteger(data.paso) ||
    data.paso < 1 ||
    typeof data.total_pasos !== 'number' ||
    !Number.isInteger(data.total_pasos) ||
    data.total_pasos < data.paso ||
    typeof data.pagina !== 'string' ||
    !data.pagina.startsWith('/') ||
    typeof data.elemento !== 'string' ||
    !data.elemento.trim() ||
    typeof data.accion !== 'string' ||
    !ALLOWED_ACTIONS.has(data.accion) ||
    typeof data.texto !== 'string' ||
    !data.texto.trim()
  ) {
    return null
  }

  return {
    proceso: data.proceso,
    paso: data.paso,
    total_pasos: data.total_pasos,
    pagina: data.pagina,
    elemento: data.elemento,
    accion: data.accion as GuideAction,
    texto: data.texto,
  }
}

export function toStepCompletedPayload(step: Pick<GuideStepPayload, 'proceso' | 'paso'>): StepCompletedPayload {
  return {
    proceso: step.proceso,
    paso: step.paso,
  }
}

export function toOutsideActionPayload(step: Pick<GuideStepPayload, 'proceso' | 'paso'>): OutsideActionPayload {
  return {
    proceso: step.proceso,
    paso: step.paso,
  }
}
