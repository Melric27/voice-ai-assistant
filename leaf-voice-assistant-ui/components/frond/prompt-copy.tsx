'use client'

import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

type PromptCopyProps = {
  prompt: string
  hint: string
  liveText: string
  listening: boolean
  onStop: () => void
}

export function PromptCopy({ prompt, hint, liveText, listening, onStop }: PromptCopyProps) {
  const [shown, setShown] = useState(prompt)
  const [fading, setFading] = useState(false)

  useEffect(() => {
    if (prompt === shown) return
    setFading(true)
    const timer = setTimeout(() => {
      setShown(prompt)
      setFading(false)
    }, 250)
    return () => clearTimeout(timer)
  }, [prompt, shown])

  return (
    <div className="mt-1 flex min-h-28 flex-col items-center gap-2.5 text-center">
      <h1
        className={cn(
          'text-[clamp(24px,3.2vw,32px)] font-light tracking-tight text-balance transition-opacity duration-500',
          fading && 'opacity-0',
        )}
      >
        {shown}
      </h1>
      <p className="text-sm tracking-wide text-sage">{hint}</p>
      <p aria-live="polite" className="min-h-6 max-w-lg text-[15px] text-pretty text-aqua">
        {liveText}
      </p>
      <button
        type="button"
        onClick={onStop}
        tabIndex={listening ? 0 : -1}
        aria-hidden={!listening}
        className="frond-stop frond-glass inline-flex cursor-pointer items-center gap-2 rounded-full px-4.5 py-2 text-sm tracking-wide hover:bg-ivory/10 focus-visible:outline-[1.5px] focus-visible:outline-offset-3 focus-visible:outline-aqua"
      >
        <i className="size-2.25 rounded-[2px] bg-ivory" />
        Stop listening
      </button>
    </div>
  )
}
