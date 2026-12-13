'use client'

import { useFrond } from '@/hooks/use-frond'
import { PHASE_COPY } from '@/lib/frond/content'
import { Conversation } from './conversation'
import { LeafButton } from './leaf-button'
import { PlaybackBar } from './playback-bar'
import { PromptCopy } from './prompt-copy'
import { WaterCanvas } from './water-canvas'

export function FrondApp() {
  const frond = useFrond()
  const { phase, playback, error, clearError } = frond
  const copy = PHASE_COPY[phase]
  const paused = phase === 'speaking' && !playback.playing && !playback.done
  const listening = phase === 'listening'

  return (
    <div data-state={phase} className="relative min-h-screen overflow-x-hidden bg-forest font-sans text-ivory antialiased">
      <div className="frond-bg" aria-hidden="true" />
      <img src="/images/fern.png" alt="" aria-hidden="true" className="frond-fern -top-[6%] -right-[8%]" />
      <img
        src="/images/fern.png"
        alt=""
        aria-hidden="true"
        className="frond-fern -bottom-[14%] -left-[12%] rotate-[168deg] opacity-[0.09]!"
      />

      {/* Single controlled HTML audio element for Piper WAV playback */}
      <audio ref={frond.audioRef} preload="auto" className="hidden" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-11 sm:py-7">
          <div className="flex items-baseline gap-2.5">
            <span className="text-[19px] font-semibold tracking-tight">frond</span>
            <span className="hidden text-xs tracking-[0.08em] text-sage uppercase sm:inline">Voice companion</span>
          </div>
          <div
            role="status"
            aria-live="polite"
            className="frond-glass flex items-center gap-2.5 rounded-full py-1.5 pr-3.5 pl-3 text-xs tracking-[0.06em] text-sage uppercase"
          >
            <span className="frond-dot size-1.75 rounded-full" />
            <span>{paused ? 'Paused' : copy.status}</span>
          </div>
        </header>

        <main className="flex flex-1 flex-col items-center px-6 pb-14">
          <div className="relative -mt-2 grid aspect-square w-[min(88vw,520px)] place-items-center">
            <WaterCanvas simRef={frond.waterRef} leafRef={frond.leafRef} />
            <LeafButton
              ref={frond.leafRef}
              listening={listening}
              disabled={phase === 'thinking'}
              onPress={frond.toggleListening}
            />
          </div>

          <PromptCopy
            prompt={frond.promptOverride ?? copy.prompt}
            hint={copy.hint}
            liveText={frond.liveText}
            listening={listening}
            onStop={frond.stopListening}
          />

          {error && (
            <div
              role="alert"
              className="frond-glass mt-4 flex w-full max-w-lg animate-rise items-center justify-between gap-3 rounded-2xl border-aqua/30 px-4 py-3 text-sm text-ivory"
            >
              <span className="text-pretty text-sage">{error}</span>
              <button
                type="button"
                onClick={clearError}
                className="flex-none cursor-pointer rounded-full border border-glass-line px-3 py-1 text-xs tracking-wide text-aqua transition-colors hover:bg-ivory/10 focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-aqua"
              >
                Dismiss
              </button>
            </div>
          )}

          <Conversation exchanges={frond.exchanges} litWords={playback.litWords} />
          <PlaybackBar playback={playback} onToggle={frond.toggleSpeech} onReplay={frond.replaySpeech} />
        </main>
      </div>
    </div>
  )
}
