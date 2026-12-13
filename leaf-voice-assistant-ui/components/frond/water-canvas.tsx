'use client'

import { type RefObject, useEffect, useRef } from 'react'
import { WaterSim } from '@/lib/frond/water-sim'

type WaterCanvasProps = {
  simRef: RefObject<WaterSim | null>
  leafRef: RefObject<HTMLButtonElement | null>
}

export function WaterCanvas({ simRef, leafRef }: WaterCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const leaf = leafRef.current
    if (!canvas || !leaf) return
    const sim = new WaterSim(canvas, leaf)
    simRef.current = sim
    const observer = new ResizeObserver(() => sim.resize())
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      simRef.current = null
    }
  }, [simRef, leafRef])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="frond-water pointer-events-none absolute -top-[35%] -left-[35%] h-[170%] w-[170%]"
    />
  )
}
