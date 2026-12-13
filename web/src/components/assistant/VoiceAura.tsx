import { cn } from '@/lib/utils'

export type VoiceAuraState = 'idle' | 'listening' | 'user' | 'speaking'

/** Decorative voice ring: blue while listening to the user, orange while the assistant speaks. */
export const VoiceAura = ({ state, className }: { state: VoiceAuraState; className?: string }) => {
  return (
    <div
      aria-hidden="true"
      data-testid="voice-aura"
      data-state={state}
      className={cn('voice-aura', className)}
    >
      <span className="voice-aura__glow" />
      <span className="voice-aura__ring" />
      <span className="voice-aura__ring voice-aura__ring--2" />
      <span className="voice-aura__ring voice-aura__ring--3" />
    </div>
  )
}
