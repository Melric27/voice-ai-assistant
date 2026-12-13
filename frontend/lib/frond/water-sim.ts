import type { Phase } from './content'

const TAU = Math.PI * 2

type Ripple = {
  age: number
  life: number
  r0: number
  reach: number
  strength: number
  seed: number
  wob: number
}

type Particle = {
  ang: number
  rad: number
  sp: number
  size: number
  tw: number
  ph: number
  lift: number
}

export type WaterFrame = {
  time: number
  dt: number
  amp: number
  phase: Phase
  speechPlaying: boolean
}

export class WaterSim {
  private ctx: CanvasRenderingContext2D | null
  private W = 0
  private H = 0
  private cx = 0
  private cy = 0
  private R0 = 0
  private maxR = 0
  private ripples: Ripple[] = []
  private particles: Particle[]
  private reduced: boolean
  private acc = 0
  private idleIn = 1.2

  constructor(
    private canvas: HTMLCanvasElement,
    private leaf: HTMLElement,
  ) {
    this.ctx = canvas.getContext('2d')
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.particles = Array.from({ length: 24 }, () => ({
      ang: Math.random() * TAU,
      rad: 0.7 + Math.random() * 1.5,
      sp: (Math.random() - 0.5) * 0.08,
      size: 0.6 + Math.random() * 1.3,
      tw: 0.6 + Math.random() * 1.4,
      ph: Math.random() * TAU,
      lift: Math.random() * TAU,
    }))
    this.resize()
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.W = rect.width
    this.H = rect.height
    this.canvas.width = this.W * dpr
    this.canvas.height = this.H * dpr
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.cx = this.W / 2
    this.cy = this.H / 2
    const leafRect = this.leaf.getBoundingClientRect()
    this.R0 = Math.max(leafRect.width, leafRect.height) * 0.5
    this.maxR = Math.min(this.W, this.H) / 2
  }

  spawn(strength: number, opts: { delay?: number; life?: number; r0?: number } = {}) {
    if (this.reduced && strength < 0.6) return
    this.ripples.push({
      age: -(opts.delay ?? 0),
      life: (opts.life ?? 4.4) + Math.random() * 1.2,
      r0: this.R0 * (opts.r0 ?? 0.72),
      reach: this.maxR * (0.8 + Math.random() * 0.15) - this.R0 * 0.6,
      strength: Math.min(1, strength),
      seed: Math.random() * TAU,
      wob: 1.2 + Math.random() * 2.4,
    })
    if (this.ripples.length > 26) this.ripples.shift()
  }

  droplet() {
    this.spawn(1, { life: 5 })
    this.spawn(0.7, { life: 4.8, delay: 0.22 })
    this.spawn(0.45, { life: 4.6, delay: 0.5 })
  }

  frame({ time, dt, amp, phase, speechPlaying }: WaterFrame) {
    if (phase === 'idle') {
      this.idleIn -= dt
      if (this.idleIn <= 0) {
        this.spawn(0.22, { life: 6.5 })
        this.idleIn = 5 + Math.random() * 3
      }
    } else if (phase === 'listening') {
      this.acc += dt * (0.5 + amp * 4.5)
      if (this.acc >= 1) {
        this.acc = 0
        this.spawn(0.28 + amp * 0.9)
      }
    } else if (phase === 'speaking') {
      this.acc += dt * (speechPlaying ? 0.6 + amp * 2 : 0.08)
      if (this.acc >= 1) {
        this.acc = 0
        this.spawn(0.22 + amp * 0.45)
      }
    }

    const ageRate = phase === 'thinking' ? 1.7 : 1
    for (const r of this.ripples) r.age += dt * ageRate
    this.ripples = this.ripples.filter((r) => r.age < r.life)

    this.draw(time, dt, amp, phase)
  }

  private ringPath(ctx: CanvasRenderingContext2D, r: number, seed: number, wob: number, t: number, off: number) {
    ctx.beginPath()
    const N = 96
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * TAU
      const w =
        Math.sin(th * 3 + seed + t * 0.5) * wob +
        Math.sin(th * 5 - seed * 1.7 + t * 0.8) * wob * 0.6 +
        Math.sin(th * 2 + seed * 3) * wob * 0.8
      const rr = r + w + off
      const x = this.cx + Math.cos(th) * rr
      const y = this.cy + Math.sin(th) * rr * 0.9
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.closePath()
  }

  private draw(T: number, dt: number, amp: number, phase: Phase) {
    const ctx = this.ctx
    if (!ctx) return
    const { cx, cy, R0 } = this
    ctx.clearRect(0, 0, this.W, this.H)

    for (const r of this.ripples) {
      if (r.age < 0) continue
      const p = r.age / r.life
      const e = 1 - Math.pow(1 - p, 2.2)
      const rad = r.r0 + e * r.reach
      const a = Math.pow(1 - p, 1.5) * r.strength * (p < 0.06 ? p / 0.06 : 1)
      const wob = r.wob * (1 + p * 3)
      this.ringPath(ctx, rad, r.seed, wob, T, -5)
      ctx.strokeStyle = `rgba(2,12,8,${a * 0.5})`
      ctx.lineWidth = 6 * (1 - p) + 2
      ctx.stroke()
      this.ringPath(ctx, rad, r.seed, wob, T, 0)
      ctx.strokeStyle = `rgba(143,203,192,${a * 0.5})`
      ctx.lineWidth = 2.2 * (1 - p) + 0.8
      ctx.stroke()
      this.ringPath(ctx, rad, r.seed, wob, T, 3.5)
      ctx.strokeStyle = `rgba(232,238,232,${a * 0.16})`
      ctx.lineWidth = 1
      ctx.stroke()
    }

    if (phase === 'listening' || phase === 'speaking') {
      const k = phase === 'listening' ? 1 : 0.6
      const base = R0 * 1.02
      ctx.beginPath()
      for (let i = 0; i <= 180; i++) {
        const th = (i / 180) * TAU
        const n = (Math.sin(th * 7 + T * 5) + Math.sin(th * 11 - T * 7) * 0.6 + Math.sin(th * 4 + T * 3) * 0.8) / 2.4
        const rr = base + 4 + amp * 10 * k + n * amp * 24 * k
        const x = cx + Math.cos(th) * rr
        const y = cy + Math.sin(th) * rr * 0.9
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.strokeStyle = `rgba(79,175,120,${0.1 + amp * 0.5})`
      ctx.lineWidth = 1.4
      ctx.stroke()
    }

    if (phase === 'thinking') {
      for (let j = 0; j < 2; j++) {
        const ph = (Math.sin(T * 1.7 - j * 1.4) + 1) / 2
        this.ringPath(ctx, R0 * (1.02 + j * 0.14) + ph * 12, j * 2 + 1, 1.6, T, 0)
        ctx.strokeStyle = `rgba(143,203,192,${(0.06 + ph * 0.16) * (1 - j * 0.4)})`
        ctx.lineWidth = 1.3
        ctx.stroke()
      }
    }

    const boost = phase === 'listening' ? 1.5 : phase === 'speaking' ? 1.25 : 1
    for (const p of this.particles) {
      p.ang += p.sp * dt * (1 + amp * 3)
      p.lift += dt * 0.15
      const rr = R0 * p.rad + Math.sin(p.lift) * 8
      const x = cx + Math.cos(p.ang) * rr
      const y = cy + Math.sin(p.ang) * rr * 0.9 - Math.sin(p.lift * 0.7) * 6
      const a = (0.08 + 0.28 * (0.5 + 0.5 * Math.sin(T * p.tw + p.ph))) * boost
      ctx.fillStyle = `rgba(200,230,210,${Math.min(0.7, a)})`
      ctx.beginPath()
      ctx.arc(x, y, p.size, 0, TAU)
      ctx.fill()
    }
  }
}
