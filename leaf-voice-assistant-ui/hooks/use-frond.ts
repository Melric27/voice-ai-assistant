'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { answerFor, type Phase, SAMPLE_PHRASES, simulatedAmplitude } from '@/lib/frond/content'
import type { WaterSim } from '@/lib/frond/water-sim'

export type Exchange = { id: number; said: string; reply: string | null }

export type Playback = {
  visible: boolean
  elapsed: number
  duration: number
  playing: boolean
  done: boolean
  litWords: number
}

type RecognitionResultList = ArrayLike<ArrayLike<{ transcript: string }>>
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: { results: RecognitionResultList }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  abort: () => void
}
type RecognitionCtor = new () => Recognition

const INITIAL_PLAYBACK: Playback = {
  visible: false,
  elapsed: 0,
  duration: 0,
  playing: false,
  done: true,
  litWords: 0,
}

function pickVoice() {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'))
  return voices.find((v) => /natural|samantha|serena|google uk english female|aria|jenny/i.test(v.name)) ?? voices[0]
}

export function useFrond() {
  const [phase, setPhaseState] = useState<Phase>('idle')
  const [promptOverride, setPromptOverride] = useState<string | null>(null)
  const [liveText, setLiveText] = useState('')
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [playback, setPlayback] = useState<Playback>(INITIAL_PLAYBACK)

  const phaseRef = useRef<Phase>('idle')
  const waterRef = useRef<WaterSim | null>(null)
  const leafRef = useRef<HTMLButtonElement | null>(null)
  const exchangeId = useRef(0)

  const speech = useRef({
    text: '',
    words: 0,
    duration: 0,
    elapsed: 0,
    playing: false,
    done: true,
    tts: false,
    token: 0,
    publishedKey: '',
  })

  const mic = useRef<{ stream: MediaStream | null; ctx: AudioContext | null; analyser: AnalyserNode | null; data: Float32Array<ArrayBuffer> | null }>({
    stream: null,
    ctx: null,
    analyser: null,
    data: null,
  })

  const listen = useRef({
    heard: '',
    simPhrase: '',
    sampleIndex: 0,
    timers: [] as ReturnType<typeof setTimeout>[],
    recognition: null as Recognition | null,
    recognitionFailed: false,
    thinkTimer: null as ReturnType<typeof setTimeout> | null,
  })

  const setPhase = useCallback((next: Phase, override: string | null = null) => {
    phaseRef.current = next
    setPhaseState(next)
    setPromptOverride(override)
    if (next !== 'listening') setLiveText('')
  }, [])

  /* ---------- Speech playback ---------- */

  function publishPlayback() {
    const s = speech.current
    const progress = s.duration ? s.elapsed / s.duration : 0
    const litWords = Math.floor(progress * s.words + 0.001)
    const key = `${Math.round(s.elapsed * 10)}|${litWords}|${s.playing}|${s.done}`
    if (key === s.publishedKey) return
    s.publishedKey = key
    setPlayback({ visible: true, elapsed: s.elapsed, duration: s.duration, playing: s.playing, done: s.done, litWords })
  }

  function cancelTts() {
    try {
      window.speechSynthesis?.cancel()
    } catch {}
  }

  function finishSpeech() {
    const s = speech.current
    if (s.done) return
    s.done = true
    s.playing = false
    s.elapsed = s.duration
    publishPlayback()
    cancelTts()
    if (phaseRef.current === 'speaking') setPhase('idle')
  }

  function startSpeech(text: string) {
    const s = speech.current
    const token = ++s.token
    Object.assign(s, {
      text,
      words: text.split(' ').length,
      duration: text.split(/\s+/).length * 0.34 + 0.8,
      elapsed: 0,
      playing: true,
      done: false,
      tts: false,
      publishedKey: '',
    })
    publishPlayback()

    if (!('speechSynthesis' in window)) return
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = 0.95
      utterance.pitch = 1.02
      const voice = pickVoice()
      if (voice) utterance.voice = voice
      utterance.onstart = () => {
        if (token === s.token) s.tts = true
      }
      utterance.onboundary = (e) => {
        if (token === s.token && e.charIndex != null) {
          s.elapsed = Math.max(s.elapsed, (e.charIndex / text.length) * s.duration)
        }
      }
      utterance.onend = utterance.onerror = () => {
        if (token === s.token) {
          s.tts = false
          finishSpeech()
        }
      }
      window.speechSynthesis.speak(utterance)
    } catch {}
  }

  function tickSpeech(dt: number) {
    const s = speech.current
    if (!s.playing || s.done) return
    s.elapsed = Math.min(s.duration * (s.tts ? 0.985 : 1), s.elapsed + dt)
    if (s.elapsed >= s.duration && !s.tts) finishSpeech()
    else publishPlayback()
  }

  function stopSpeech() {
    const s = speech.current
    s.token++
    s.playing = false
    s.done = true
    cancelTts()
    if (s.text) publishPlayback()
  }

  function replaySpeech() {
    if (!speech.current.text) return
    setPhase('speaking')
    startSpeech(speech.current.text)
  }

  function toggleSpeech() {
    const s = speech.current
    if (s.done) return replaySpeech()
    s.playing = !s.playing
    try {
      if (s.playing) window.speechSynthesis.resume()
      else window.speechSynthesis.pause()
    } catch {}
    publishPlayback()
  }

  /* ---------- Microphone ---------- */

  async function startMic() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const Ctx =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      mic.current = { stream, ctx, analyser, data: new Float32Array(analyser.fftSize) }
      return true
    } catch {
      mic.current.analyser = null
      return false
    }
  }

  function stopMic() {
    const m = mic.current
    m.stream?.getTracks().forEach((t) => t.stop())
    m.ctx?.close().catch(() => {})
    mic.current = { stream: null, ctx: null, analyser: null, data: null }
  }

  function readAmplitude(t: number) {
    const { analyser, data } = mic.current
    if (!analyser || !data) return simulatedAmplitude(t)
    analyser.getFloatTimeDomainData(data)
    let sum = 0
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i]
    return Math.min(1, Math.sqrt(sum / data.length) * 7)
  }

  /* ---------- Listening ---------- */

  function setHeard(text: string) {
    listen.current.heard = text
    setLiveText(text)
  }

  function clearSimTimers() {
    listen.current.timers.forEach(clearTimeout)
    listen.current.timers = []
  }

  function simulateTranscript() {
    const l = listen.current
    clearSimTimers()
    l.simPhrase = SAMPLE_PHRASES[l.sampleIndex++ % SAMPLE_PHRASES.length]
    const words = l.simPhrase.split(' ')
    words.forEach((_, i) => {
      l.timers.push(
        setTimeout(() => {
          if (phaseRef.current === 'listening') setHeard(words.slice(0, i + 1).join(' '))
        }, 700 + i * 330),
      )
    })
    l.timers.push(
      setTimeout(() => {
        if (phaseRef.current === 'listening') finishListening()
      }, 700 + words.length * 330 + 1100),
    )
  }

  function startRecognition() {
    const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition
    if (!SR) return false
    const l = listen.current
    try {
      l.recognitionFailed = false
      const recognition = new SR()
      recognition.lang = 'en-US'
      recognition.interimResults = true
      recognition.continuous = false
      recognition.onresult = (e) => {
        setHeard(
          Array.from(e.results)
            .map((r) => r[0].transcript)
            .join(''),
        )
      }
      recognition.onerror = () => {
        l.recognitionFailed = true
        if (phaseRef.current === 'listening' && !l.heard) simulateTranscript()
      }
      recognition.onend = () => {
        if (l.recognitionFailed || phaseRef.current !== 'listening') return
        if (l.heard) finishListening()
        else {
          cleanupListening()
          setPhase('idle', 'I didn’t quite catch that.')
        }
      }
      l.recognition = recognition
      recognition.start()
      return true
    } catch {
      return false
    }
  }

  function cleanupListening() {
    const l = listen.current
    clearSimTimers()
    if (l.recognition) {
      l.recognition.onend = null
      try {
        l.recognition.abort()
      } catch {}
      l.recognition = null
    }
    stopMic()
  }

  async function startListening() {
    stopSpeech()
    listen.current.heard = ''
    listen.current.simPhrase = ''
    setPhase('listening')
    waterRef.current?.droplet()
    const micReady = await startMic()
    if (phaseRef.current !== 'listening') {
      stopMic()
      return
    }
    if (!(micReady && startRecognition())) simulateTranscript()
  }

  function stopListening() {
    if (phaseRef.current !== 'listening') return
    const l = listen.current
    if (l.heard || l.simPhrase) finishListening()
    else {
      cleanupListening()
      setPhase('idle')
    }
  }

  function finishListening() {
    const { heard, simPhrase } = listen.current
    const text = heard && heard.length >= simPhrase.length ? heard : simPhrase || heard
    cleanupListening()
    const id = ++exchangeId.current
    setExchanges((prev) => [...prev.slice(-2), { id, said: text.trim(), reply: null }])
    setPhase('thinking')
    listen.current.thinkTimer = setTimeout(
      () => {
        if (phaseRef.current === 'thinking') respond(id, text)
      },
      1700 + Math.random() * 800,
    )
  }

  function respond(id: number, question: string) {
    const answer = answerFor(question)
    setExchanges((prev) => prev.map((e) => (e.id === id ? { ...e, reply: answer } : e)))
    setPhase('speaking')
    startSpeech(answer)
  }

  function toggleListening() {
    const current = phaseRef.current
    if (current === 'listening') stopListening()
    else if (current === 'idle' || current === 'speaking') void startListening()
  }

  /* ---------- Frame loop & input ---------- */

  // The loop and listeners only touch refs and stable setters, so the first-render closures stay valid.
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let time = 0
    let amp = 0

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time += dt
      const current = phaseRef.current
      let raw = 0
      if (current === 'listening') raw = readAmplitude(time)
      else if (current === 'speaking' && speech.current.playing) raw = simulatedAmplitude(time * 1.15) * 0.75
      amp += (raw - amp) * (raw > amp ? 0.3 : 0.06)
      leafRef.current?.style.setProperty('--amp', amp.toFixed(3))
      waterRef.current?.frame({ time, dt, amp, phase: current, speechPlaying: speech.current.playing })
      tickSpeech(dt)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !e.repeat) {
        e.preventDefault()
        toggleListening()
      }
      if (e.key === 'Escape' && phaseRef.current === 'listening') stopListening()
    }
    window.addEventListener('keydown', onKey)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      cleanupListening()
      if (listen.current.thinkTimer) clearTimeout(listen.current.thinkTimer)
      speech.current.token++
      cancelTts()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    phase,
    promptOverride,
    liveText,
    exchanges,
    playback,
    waterRef,
    leafRef,
    toggleListening,
    stopListening,
    toggleSpeech,
    replaySpeech,
  }
}
