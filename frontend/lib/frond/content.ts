export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking'

export const PHASE_COPY: Record<Phase, { status: string; prompt: string; hint: string }> = {
  idle: { status: 'Resting', prompt: "Whenever you're ready.", hint: 'Tap the leaf, or press Space' },
  listening: { status: 'Listening', prompt: 'Listening…', hint: 'Tap the leaf or press Esc when you’re done' },
  thinking: { status: 'Thinking', prompt: 'Gathering my thoughts…', hint: '' },
  speaking: { status: 'Speaking', prompt: 'Here’s what I found.', hint: 'Tap the leaf to interrupt' },
}

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}
