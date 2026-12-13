import type { Exchange } from '@/hooks/use-frond'
import { cn } from '@/lib/utils'

type ConversationProps = {
  exchanges: Exchange[]
  litWords: number
}

export function Conversation({ exchanges, litWords }: ConversationProps) {
  return (
    <section aria-label="Conversation" aria-live="polite" className="mt-5.5 flex w-full max-w-160 flex-col gap-7.5">
      {exchanges.map((exchange, index) => {
        const isCurrent = index === exchanges.length - 1
        return (
          <article
            key={exchange.id}
            className={cn('flex animate-rise flex-col gap-3', !isCurrent && 'text-[0.92em] opacity-40')}
          >
            <p className="flex flex-col gap-1 text-[15px] text-sage sm:flex-row sm:items-baseline sm:gap-3">
              <span className="flex-none text-[11px] tracking-[0.12em] text-emerald uppercase">You</span>
              <span>{`“${exchange.said}”`}</span>
            </p>
            {exchange.reply && (
              <p className="text-[clamp(18px,2vw,21px)] leading-relaxed tracking-tight text-pretty sm:pl-11.5">
                {exchange.reply.split(' ').map((word, i) => (
                  <span key={i} className="frond-word" data-on={!isCurrent || i < litWords}>
                    {`${word} `}
                  </span>
                ))}
              </p>
            )}
          </article>
        )
      })}
    </section>
  )
}
