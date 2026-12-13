export type Phase = 'idle' | 'listening' | 'thinking' | 'speaking'

export const PHASE_COPY: Record<Phase, { status: string; prompt: string; hint: string }> = {
  idle: { status: 'Resting', prompt: "Whenever you're ready.", hint: 'Tap the leaf, or press Space' },
  listening: { status: 'Listening', prompt: 'Listening…', hint: 'Tap the leaf or press Esc when you’re done' },
  thinking: { status: 'Thinking', prompt: 'Gathering my thoughts…', hint: '' },
  speaking: { status: 'Speaking', prompt: 'Here’s what I found.', hint: 'Tap the leaf to interrupt' },
}

export const SAMPLE_PHRASES = [
  'What does my afternoon look like?',
  'Help me find a moment to breathe.',
  'Remind me to water the ferns tonight.',
  'Is it going to rain later?',
]

export function answerFor(question: string) {
  const q = question.toLowerCase()
  if (/afternoon|today|schedule|calendar|plan/.test(q))
    return "Your afternoon is gentle. A call with Mara at three, then nothing until the quiet hour you set aside for writing at five. I'll keep that hour protected."
  if (/breath|calm|stress|moment|relax|rest/.test(q))
    return "Of course. Let's take one slow breath together — in for four, hold for a moment, and out for six. Your next meeting isn't for another forty minutes, so there's room to settle."
  if (/remind|water|tonight|later on/.test(q))
    return "Done. I'll remind you at eight this evening to water the ferns — just after sunset, when the soil holds moisture best."
  if (/weather|rain|outside|walk/.test(q))
    return "It's cool and overcast, around fourteen degrees, with light rain arriving after six. A walk now would catch the last of the dry air."
  return "I'm a design prototype, so I can't reach the wider world just yet. But this is where my answer would settle — clear, unhurried, and easy to come back to."
}

export function simulatedAmplitude(t: number) {
  const gate = Math.max(0, (Math.sin(t * 1.3) + Math.sin(t * 2.9 + 1.2) * 0.7 + 0.4) / 2.1)
  const syllable = 0.45 + 0.55 * Math.abs(Math.sin(t * 8.5 + Math.sin(t * 3)))
  return Math.min(1, gate * syllable * 1.1)
}

export function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}
