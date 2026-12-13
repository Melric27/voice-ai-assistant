import type { Ref } from 'react'

type LeafButtonProps = {
  ref: Ref<HTMLButtonElement>
  listening: boolean
  disabled: boolean
  onPress: () => void
}

const VEINS = [
  { d: 'M102 68 Q 128 60 152 48', w: 1.2 },
  { d: 'M103 98 Q 138 90 168 80', w: 1.2 },
  { d: 'M104 130 Q 140 126 176 118', w: 1.2 },
  { d: 'M103 162 Q 134 162 166 170', w: 1.1 },
  { d: 'M101 194 Q 124 198 146 208', w: 1 },
  { d: 'M102 58 Q 82 52 64 40', w: 1.2 },
  { d: 'M103 86 Q 72 78 44 74', w: 1.2 },
  { d: 'M104 118 Q 68 112 30 110', w: 1.2 },
  { d: 'M103 150 Q 70 148 30 156', w: 1.1 },
  { d: 'M101 182 Q 76 186 48 198', w: 1 },
  { d: 'M100 212 Q 84 216 70 226', w: 0.9 },
]

const LEAF_PATH = 'M101 14 C 146 38, 184 92, 174 152 C 166 200, 132 232, 99 238 C 66 230, 30 202, 26 148 C 22 92, 58 44, 101 14 Z'

export function LeafButton({ ref, listening, disabled, onPress }: LeafButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? 'Stop listening' : 'Start speaking'}
      className="frond-leaf relative aspect-[200/262] w-[42%] cursor-pointer rounded-[48%] border-0 bg-transparent disabled:cursor-progress sm:w-[38%]"
    >
      <span className="frond-leaf-shadow pointer-events-none absolute inset-x-[2%] top-[18%] -bottom-[6%] left-[14%] rounded-full" />
      <span className="frond-leaf-inner absolute inset-0">
        <svg viewBox="0 0 200 262" aria-hidden="true" className="block size-full overflow-visible">
          <defs>
            <linearGradient id="frond-lf" x1="18%" y1="0%" x2="82%" y2="100%">
              <stop offset="0" stopColor="#86d6a6" stopOpacity=".92" />
              <stop offset=".42" stopColor="#4FAF78" stopOpacity=".8" />
              <stop offset="1" stopColor="#17503a" stopOpacity=".92" />
            </linearGradient>
            <radialGradient id="frond-glow" cx="38%" cy="28%" r="70%">
              <stop offset="0" stopColor="#E8EEE8" stopOpacity=".38" />
              <stop offset=".55" stopColor="#E8EEE8" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="frond-deep" cx="78%" cy="88%" r="60%">
              <stop offset="0" stopColor="#071B14" stopOpacity=".55" />
              <stop offset="1" stopColor="#071B14" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="frond-sheen" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#E8EEE8" stopOpacity=".55" />
              <stop offset="1" stopColor="#E8EEE8" stopOpacity="0" />
            </linearGradient>
            <clipPath id="frond-clip">
              <path d={LEAF_PATH} />
            </clipPath>
          </defs>

          <path d="M99 236 C 98 246, 93 254, 84 259" fill="none" stroke="#2e7a52" strokeWidth="3" strokeLinecap="round" />
          <path d={LEAF_PATH} fill="url(#frond-lf)" />
          <g clipPath="url(#frond-clip)">
            <rect width="200" height="262" fill="url(#frond-glow)" />
            <rect width="200" height="262" fill="url(#frond-deep)" />
            <g fill="none" stroke="#E8EEE8" strokeLinecap="round" strokeOpacity=".2">
              <path d="M101 26 C 105 90, 104 170, 99 238" strokeWidth="2.2" strokeOpacity=".3" />
              {VEINS.map((v) => (
                <path key={v.d} d={v.d} strokeWidth={v.w} />
              ))}
            </g>
            <path d="M28 70 C 62 26, 120 8, 176 36 L 176 52 C 128 30, 70 40, 28 104 Z" fill="url(#frond-sheen)" opacity=".3" />
          </g>
          <path d={LEAF_PATH} fill="none" stroke="#E8EEE8" strokeOpacity=".3" strokeWidth="1.1" />

          <circle cx="102" cy="128" r="27" fill="#071B14" fillOpacity=".22" stroke="#E8EEE8" strokeOpacity=".28" strokeWidth="1" />
          <ellipse cx="94" cy="116" rx="11" ry="6" fill="#E8EEE8" fillOpacity=".16" transform="rotate(-30 94 116)" />
          <g fill="none" stroke="#E8EEE8" strokeWidth="2.4" strokeLinecap="round">
            <rect x="95" y="111" width="14" height="23" rx="7" fill="#E8EEE8" fillOpacity=".12" />
            <path d="M88 126 a14 14 0 0 0 28 0" />
            <path d="M102 140 v6" />
          </g>
        </svg>
      </span>
    </button>
  )
}
