import type { Playback } from '@/hooks/use-frond'
import { formatTime } from '@/lib/frond/content'

type PlaybackBarProps = {
  playback: Playback
  onToggle: () => void
  onReplay: () => void
}

const focusRing = 'focus-visible:outline-[1.5px] focus-visible:outline-offset-3 focus-visible:outline-aqua'

export function PlaybackBar({ playback, onToggle, onReplay }: PlaybackBarProps) {
  if (!playback.visible) return null
  const { elapsed, duration, playing, done } = playback
  const percent = duration ? (elapsed / duration) * 100 : 0
  const showPause = playing && !done

  return (
    <div className="flex w-full max-w-160">
      <div className="frond-glass mt-5.5 flex w-full animate-rise items-center gap-3 rounded-full py-2 pr-4 pl-2 [animation-delay:200ms] sm:ml-11.5 sm:w-[min(calc(100%-46px),420px)]">
        <button
          type="button"
          onClick={onToggle}
          aria-label={showPause ? 'Pause' : done ? 'Play again' : 'Resume'}
          className={`grid size-9.5 flex-none cursor-pointer place-items-center rounded-full bg-emerald text-forest transition-transform hover:scale-105 ${focusRing}`}
        >
          {showPause ? (
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1.2" />
              <rect x="14" y="5" width="4" height="14" rx="1.2" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden="true">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={onReplay}
          aria-label="Replay response"
          className={`grid size-8.5 flex-none cursor-pointer place-items-center rounded-full border border-glass-line text-ivory transition-transform hover:scale-105 ${focusRing}`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v5h5" />
          </svg>
        </button>
        <div
          role="progressbar"
          aria-label="Response playback"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percent)}
          className="h-0.75 flex-1 overflow-hidden rounded-full bg-ivory/15"
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-emerald to-aqua transition-[width] duration-100 ease-linear"
            style={{ width: `${percent.toFixed(1)}%` }}
          />
        </div>
        <span className="flex-none text-xs text-sage tabular-nums">
          {formatTime(elapsed)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  )
}
