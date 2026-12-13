import {
  ParticipantEvent,
  type RemoteParticipant,
  type RemoteTrack,
  Room,
  RoomEvent,
  type RpcInvocationData,
  type TextStreamReader,
  Track,
} from 'livekit-client'
import { api } from '@/lib/api'
import {
  type AssistantConnectionStatus,
  type GuideStepPayload,
  type OutsideActionPayload,
  parseGuideStepPayload,
  type StepCompletedPayload,
  type StepHelpPayload,
  toOutsideActionPayload,
  toStepCompletedPayload,
} from '@/lib/guide-protocol'

const ALLOWED_INTERNAL_ROUTES = new Set([
  '/',
  '/login',
  '/registro',
  '/tarjetas/solicitar',
  '/creditos/solicitar',
  '/certificados',
])

export interface TokenResponse {
  token: string
  sala: string
  url: string
}

export interface LiveKitSessionCallbacks {
  onStatusChange: (status: AssistantConnectionStatus, detail?: string) => void
  onTranscript: (entry: {
    segmentId: string
    role: 'assistant' | 'user'
    text: string
    isFinal: boolean
  }) => void
  onGuideStep: (step: GuideStepPayload) => 'ok' | 'otra_pagina' | 'no_encontrado'
  onNavigate: (ruta: string) => void
  onCloseAssistant?: () => void
}

/** Read-only token that lets the assistant answer about the signed-in user's own movimientos. */
export async function fetchAssistantDataToken(): Promise<string | undefined> {
  try {
    const { token } = await api<{ token: string }>('/asistente/token', {})
    return token
  } catch {
    return undefined // Signed out (401) or backend unavailable: the assistant still guides, without account data.
  }
}

export async function fetchLiveKitToken(
  tokenUrl: string,
  fetchFn: typeof fetch = fetch,
  mcpToken?: string,
): Promise<TokenResponse> {
  const response = await fetchFn(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(mcpToken ? { mcp_token: mcpToken } : {}),
  })
  if (!response.ok) {
    throw new Error(`No se pudo obtener acceso a la sala de voz (HTTP ${response.status}).`)
  }
  const data = (await response.json()) as Partial<TokenResponse>
  if (
    typeof data.token !== 'string' ||
    !data.token ||
    typeof data.url !== 'string' ||
    !data.url.startsWith('ws')
  ) {
    throw new Error('Respuesta de token de voz inválida.')
  }
  return {
    token: data.token,
    sala: typeof data.sala === 'string' ? data.sala : '',
    url: data.url,
  }
}

/** Manages the live WebRTC room, audio playback, live transcriptions, and bidirectional RPCs. */
export class LiveKitAssistantSession {
  private room: Room | null = null
  private agentIdentity: string | null = null
  private audioElements = new Set<HTMLMediaElement>()
  private userSpeaking = false
  private agentSpeaking = false
  private agentState: 'listening' | 'thinking' | 'speaking' | null = null

  constructor(
    private readonly tokenUrl: string,
    private readonly callbacks: LiveKitSessionCallbacks,
  ) {}

  async connect(): Promise<void> {
    this.callbacks.onStatusChange('connecting')

    const { token, url } = await fetchLiveKitToken(this.tokenUrl, fetch, await fetchAssistantDataToken())
    const room = new Room({ adaptiveStream: true, dynacast: true })
    this.room = room

    this.registerHandlers(room)

    await room.connect(url, token)

    for (const participant of room.remoteParticipants.values()) {
      this.rememberAgent(participant)
    }

    // Start with microphone enabled + AEC/noise suppression to avoid speaker echo interrupting the agent.
    try {
      await room.localParticipant.setMicrophoneEnabled(true, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      })
      this.callbacks.onStatusChange('listening')
    } catch {
      this.callbacks.onStatusChange(
        'listening',
        'Micrófono sin permiso. Puedes escribir tus preguntas en el chat.',
      )
    }
  }

  private emitVoiceStatus() {
    if (this.agentSpeaking || this.agentState === 'speaking') {
      this.callbacks.onStatusChange('speaking')
    } else if (this.userSpeaking) {
      this.callbacks.onStatusChange('user_speaking')
    } else if (this.agentState === 'thinking') {
      this.callbacks.onStatusChange('thinking')
    } else {
      this.callbacks.onStatusChange('listening')
    }
  }

  private rememberAgent(participant: RemoteParticipant) {
    if (!this.agentIdentity || participant.identity.toLowerCase().includes('agent')) {
      this.agentIdentity = participant.identity
    }
    const state = participant.attributes?.['lk.agent.state']
    if (state === 'listening' || state === 'thinking' || state === 'speaking') {
      this.agentState = state
    }
  }

  private registerHandlers(room: Room) {
    room.on(RoomEvent.ParticipantConnected, (participant) => {
      this.rememberAgent(participant)
    })

    room.on(RoomEvent.ParticipantAttributesChanged, (changed, participant) => {
      if (participant.identity === room.localParticipant.identity) return
      const nextState = changed['lk.agent.state']
      if (nextState === 'listening' || nextState === 'thinking' || nextState === 'speaking') {
        this.agentState = nextState
        this.emitVoiceStatus()
      }
    })

    room.localParticipant.on(ParticipantEvent.IsSpeakingChanged, (speaking: boolean) => {
      this.userSpeaking = speaking
      this.emitVoiceStatus()
    })

    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind !== Track.Kind.Audio) return
      const el = track.attach()
      el.autoplay = true
      el.style.display = 'none'
      document.body.appendChild(el)
      this.audioElements.add(el)
    })

    room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
      for (const el of track.detach()) {
        el.remove()
        this.audioElements.delete(el)
      }
    })

    room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      const localId = room.localParticipant.identity
      this.userSpeaking = speakers.some((p) => p.identity === localId)
      this.agentSpeaking = speakers.some((p) => p.identity !== localId)
      this.emitVoiceStatus()
    })

    room.on(RoomEvent.Disconnected, () => {
      this.userSpeaking = false
      this.agentSpeaking = false
      this.agentState = null
      this.cleanupAudio()
      this.callbacks.onStatusChange('idle')
    })

    room.registerTextStreamHandler(
      'lk.transcription',
      async (reader: TextStreamReader, participantInfo: { identity: string }) => {
        const segmentId =
          reader.info.attributes?.['lk.segment_id'] ??
          reader.info.id ??
          `${participantInfo.identity}-${Date.now()}`
        const isLocal = participantInfo.identity === room.localParticipant.identity
        const role: 'assistant' | 'user' = isLocal ? 'user' : 'assistant'
        if (!isLocal && !this.agentIdentity) {
          this.agentIdentity = participantInfo.identity
        }

        const isFinalAttr = reader.info.attributes?.['lk.transcription_final']
        let accumulated = ''
        for await (const chunk of reader) {
          accumulated += chunk
          const partial = accumulated.trim()
          if (partial) {
            this.callbacks.onTranscript({
              segmentId,
              role,
              text: partial,
              isFinal: false,
            })
          }
        }

        const finalText = accumulated.trim()
        if (finalText) {
          this.callbacks.onTranscript({
            segmentId,
            role,
            text: finalText,
            isFinal: isFinalAttr !== 'false',
          })
        }
      },
    )

    room.registerRpcMethod('guiar_paso', async (data: RpcInvocationData) => {
      this.agentIdentity = data.callerIdentity
      let parsed: unknown
      try {
        parsed = JSON.parse(data.payload)
      } catch {
        return 'invalid_payload'
      }
      const step = parseGuideStepPayload(parsed)
      if (!step) return 'invalid_payload'
      return this.callbacks.onGuideStep(step)
    })

    room.registerRpcMethod('ir_a_pagina', async (data: RpcInvocationData) => {
      this.agentIdentity = data.callerIdentity
      try {
        const parsed = JSON.parse(data.payload) as { ruta?: unknown }
        if (typeof parsed.ruta === 'string' && ALLOWED_INTERNAL_ROUTES.has(parsed.ruta)) {
          this.callbacks.onNavigate(parsed.ruta)
          return 'ok'
        }
      } catch {
        return 'invalid_payload'
      }
      return 'ruta_no_permitida'
    })

    room.registerRpcMethod('cerrar_asistente', async (data: RpcInvocationData) => {
      this.agentIdentity = data.callerIdentity
      this.callbacks.onCloseAssistant?.()
      return 'ok'
    })
  }

  async setMicEnabled(enabled: boolean): Promise<boolean> {
    if (!this.room) return false
    try {
      await this.room.localParticipant.setMicrophoneEnabled(
        enabled,
        enabled
          ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : undefined,
      )
      return this.room.localParticipant.isMicrophoneEnabled
    } catch {
      this.callbacks.onStatusChange(
        'listening',
        'No se pudo activar el micrófono. Revisa el permiso del navegador o escribe abajo.',
      )
      return false
    }
  }

  isMicEnabled(): boolean {
    return Boolean(this.room?.localParticipant.isMicrophoneEnabled)
  }

  async sendChat(text: string): Promise<void> {
    if (!this.room) return
    try {
      await this.room.localParticipant.sendText(text, { topic: 'lk.chat' })
    } catch {
      this.callbacks.onStatusChange(
        'error',
        'No se pudo enviar el mensaje porque la sala no está conectada.',
      )
    }
  }

  async notifyStepCompleted(payload: StepCompletedPayload): Promise<void> {
    await this.performAgentRpc('paso_completado', toStepCompletedPayload(payload))
  }

  async notifyOutsideAction(payload: OutsideActionPayload): Promise<void> {
    await this.performAgentRpc('accion_fuera', toOutsideActionPayload(payload))
  }

  async notifyStepHelp(payload: StepHelpPayload): Promise<void> {
    await this.performAgentRpc('solicitar_ayuda_paso', {
      tipo: payload.tipo,
      proceso: payload.proceso,
      paso: payload.paso,
    })
  }

  private async performAgentRpc(method: string, payload: object): Promise<void> {
    if (!this.room) return
    const destination =
      this.agentIdentity ?? this.room.remoteParticipants.values().next().value?.identity
    if (!destination) return
    try {
      await this.room.localParticipant.performRpc({
        destinationIdentity: destination,
        method,
        payload: JSON.stringify(payload),
        responseTimeout: 8000,
      })
    } catch {
      // Non-fatal: the user remains on screen and can continue via voice or chat.
    }
  }

  private cleanupAudio() {
    for (const el of this.audioElements) {
      el.remove()
    }
    this.audioElements.clear()
  }

  async disconnect(): Promise<void> {
    this.cleanupAudio()
    const current = this.room
    this.room = null
    this.agentIdentity = null
    if (current) {
      await current.disconnect()
    }
  }
}
