'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Phase } from '@/lib/frond/content'
import type { WaterSim } from '@/lib/frond/water-sim'

export type Exchange = { id: number; said: string; reply: string | null }

export type ConversationSummary = {
  id: string
  created_at: string
  updated_at: string
  last_message: string | null
  message_count: number
}

type ConversationListResponse = {
  conversations: ConversationSummary[]
}

type StoredMessage = {
  id: number
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

type ConversationDetails = {
  id: string
  messages: StoredMessage[]
}

const ACTIVE_CONVERSATION_KEY = 'frond_active_conversation_id'

export type Playback = {
  visible: boolean
  elapsed: number
  duration: number
  playing: boolean
  done: boolean
  litWords: number
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '')

const INITIAL_PLAYBACK: Playback = {
  visible: false,
  elapsed: 0,
  duration: 0,
  playing: false,
  done: true,
  litWords: 0,
}

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
]

function pickSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined
  }
  return PREFERRED_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
}

function filenameForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase()
  if (lower.includes('ogg')) return 'recording.ogg'
  if (lower.includes('mp4') || lower.includes('m4a')) return 'recording.mp4'
  if (lower.includes('wav')) return 'recording.wav'
  return 'recording.webm'
}

function decodeHeaderValue(value: string | null): string {
  if (!value) return ''
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function mapMessagesToExchanges(messages: StoredMessage[]): Exchange[] {
  const result: Exchange[] = []
  let pendingUser: StoredMessage | null = null

  for (const message of messages) {
    if (message.role === 'user') {
      if (pendingUser) {
        result.push({
          id: pendingUser.id,
          said: pendingUser.content,
          reply: null,
        })
      }

      pendingUser = message
    } else if (message.role === 'assistant' && pendingUser) {
      result.push({
        id: pendingUser.id,
        said: pendingUser.content,
        reply: message.content,
      })

      pendingUser = null
    }
  }

  if (pendingUser) {
    result.push({
      id: pendingUser.id,
      said: pendingUser.content,
      reply: null,
    })
  }

  return result
}

function getAudioContextCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  )
}

function describeMicError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return 'Microphone permission was denied. Please allow microphone access and try again.'
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return 'No microphone was found. Please connect a microphone and try again.'
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return 'Your microphone is currently in use by another application.'
    }
  }
  return 'Could not access your microphone. Please check your browser permissions and try again.'
}

export function useFrond() {
  const [phase, setPhaseState] = useState<Phase>('idle')
  const [promptOverride, setPromptOverride] = useState<string | null>(null)
  const [liveText, setLiveText] = useState('')
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [isLoadingConversations, setIsLoadingConversations] = useState(false)
  const [isSwitchingConversation, setIsSwitchingConversation] = useState(false)
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [isRestoringConversation, setIsRestoringConversation] = useState(true)
  const [playback, setPlayback] = useState<Playback>(INITIAL_PLAYBACK)
  const [error, setError] = useState<string | null>(null)

  const phaseRef = useRef<Phase>('idle')
  const waterRef = useRef<WaterSim | null>(null)
  const leafRef = useRef<HTMLButtonElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const exchangeId = useRef(0)
  const audioUrlRef = useRef<string | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const listAbortControllerRef = useRef<AbortController | null>(null)
  const switchAbortControllerRef = useRef<AbortController | null>(null)
  const conversationIdRef = useRef<string | null>(null)
  const voiceSessionTokenRef = useRef(0)
  const micRequestIdRef = useRef(0)
  const listRequestIdRef = useRef(0)
  const switchRequestIdRef = useRef(0)
  const conversationChangeTokenRef = useRef(0)
  const mountedRef = useRef(true)

  const speech = useRef({
    text: '',
    words: 0,
    duration: 0,
    elapsed: 0,
    playing: false,
    done: true,
    publishedKey: '',
  })

  const mic = useRef<{
    stream: MediaStream | null
    recorder: MediaRecorder | null
    chunks: BlobPart[]
    ctx: AudioContext | null
    analyser: AnalyserNode | null
    data: Float32Array<ArrayBuffer> | null
    cancelled: boolean
  }>({
    stream: null,
    recorder: null,
    chunks: [],
    ctx: null,
    analyser: null,
    data: null,
    cancelled: false,
  })

  const playbackAudio = useRef<{
    ctx: AudioContext | null
    source: MediaElementAudioSourceNode | null
    analyser: AnalyserNode | null
    data: Float32Array<ArrayBuffer> | null
    attachedElement: HTMLAudioElement | null
  }>({
    ctx: null,
    source: null,
    analyser: null,
    data: null,
    attachedElement: null,
  })
  useEffect(() => {
    let cancelled = false
    const changeToken = conversationChangeTokenRef.current

    const restoreConversation = async () => {
      let savedConversationId: string | null = null

      try {
        savedConversationId = window.localStorage.getItem(
          ACTIVE_CONVERSATION_KEY
        )
      } catch {
        // Browser storage may be unavailable.
      }

      if (!savedConversationId) {
        if (!cancelled && changeToken === conversationChangeTokenRef.current) {
          setIsRestoringConversation(false)
        }
        return
      }

      if (cancelled || changeToken !== conversationChangeTokenRef.current) return

      conversationIdRef.current = savedConversationId
      setActiveConversationId(savedConversationId)

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/conversations/${encodeURIComponent(savedConversationId)}`
        )

        if (cancelled || changeToken !== conversationChangeTokenRef.current) return

        if (response.status === 404) {
          conversationIdRef.current = null
          setActiveConversationId(null)
          setExchanges([])

          try {
            window.localStorage.removeItem(ACTIVE_CONVERSATION_KEY)
          } catch {
            // Ignore storage errors.
          }

          return
        }

        if (!response.ok) {
          throw new Error(
            `Could not restore conversation. Server returned ${response.status}.`
          )
        }

        const conversation = (await response.json()) as ConversationDetails

        if (cancelled || changeToken !== conversationChangeTokenRef.current) return

        setExchanges(mapMessagesToExchanges(conversation.messages))

        // Keep newly created frontend exchange IDs above restored message IDs.
        const highestMessageId = conversation.messages.reduce(
          (highest, message) => Math.max(highest, message.id),
          0
        )

        exchangeId.current = Math.max(exchangeId.current, highestMessageId)
      } catch (err) {
        if (cancelled || changeToken !== conversationChangeTokenRef.current) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to restore your previous conversation.'
        )
      } finally {
        if (!cancelled && changeToken === conversationChangeTokenRef.current) {
          setIsRestoringConversation(false)
        }
      }
    }

    void restoreConversation()

    return () => {
      cancelled = true
    }
  }, [])
  const setPhase = useCallback((next: Phase, override: string | null = null) => {
    phaseRef.current = next
    setPhaseState(next)
    setPromptOverride(override)
    if (next !== 'listening') setLiveText('')
  }, [])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  /* ---------- Controlled HTML <audio> playback ---------- */

  const publishPlayback = useCallback(() => {
    const s = speech.current
    const progress = s.duration > 0 ? Math.min(1, s.elapsed / s.duration) : 0
    const litWords = s.done ? s.words : Math.floor(progress * s.words + 0.001)
    const key = `${Math.round(s.elapsed * 20)}|${Math.round(s.duration * 20)}|${litWords}|${s.playing}|${s.done}`
    if (key === s.publishedKey) return
    s.publishedKey = key
    setPlayback({
      visible: Boolean(audioUrlRef.current),
      elapsed: s.elapsed,
      duration: s.duration,
      playing: s.playing,
      done: s.done,
      litWords,
    })
  }, [])

  const ensurePlaybackAnalyser = useCallback((audio: HTMLAudioElement) => {
    const pa = playbackAudio.current
    if (pa.ctx) {
      if (pa.ctx.state === 'suspended') {
        pa.ctx.resume().catch(() => { })
      }
      return
    }
    const Ctx = getAudioContextCtor()
    if (!Ctx) return
    try {
      const ctx = new Ctx()
      const source = ctx.createMediaElementSource(audio)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 1024
      source.connect(analyser)
      analyser.connect(ctx.destination)
      playbackAudio.current = {
        ctx,
        source,
        analyser,
        data: new Float32Array(analyser.fftSize),
        attachedElement: audio,
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => { })
      }
    } catch {
      // Fallback gracefully if MediaElementSource cannot be attached; audio still plays via <audio>.
    }
  }, [])

  const revokeCurrentAudioUrl = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current)
      audioUrlRef.current = null
    }
  }, [])

  const stopSpeech = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      try {
        audio.currentTime = 0
      } catch { }
    }
    const s = speech.current
    s.playing = false
    s.done = true
    s.elapsed = 0
    s.publishedKey = ''
    if (audioUrlRef.current) {
      publishPlayback()
    }
  }, [publishPlayback])

  const clearPlaybackState = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
    }
    revokeCurrentAudioUrl()
    if (audio) {
      audio.removeAttribute('src')
      audio.load()
    }
    speech.current = {
      text: '',
      words: 0,
      duration: 0,
      elapsed: 0,
      playing: false,
      done: true,
      publishedKey: '',
    }
    setPlayback(INITIAL_PLAYBACK)
  }, [revokeCurrentAudioUrl])

  const startAudioPlayback = useCallback(
    async (text: string, audioBlob: Blob) => {
      const audio = audioRef.current
      if (!audio) return

      revokeCurrentAudioUrl()
      const objectUrl = URL.createObjectURL(audioBlob)
      audioUrlRef.current = objectUrl

      const words = text.trim() ? text.trim().split(/\s+/).length : 0
      const s = speech.current
      Object.assign(s, {
        text,
        words,
        duration: 0,
        elapsed: 0,
        playing: false,
        done: false,
        publishedKey: '',
      })

      audio.src = objectUrl
      audio.currentTime = 0
      audio.load()
      setPhase('speaking')
      publishPlayback()

      ensurePlaybackAnalyser(audio)

      try {
        await audio.play()
      } catch (playErr) {
        // Browser autoplay policies may block programmatic play without immediate gesture;
        // keep the response and PlaybackBar ready so user can press Play/Resume.
        if (mountedRef.current) {
          s.playing = false
          s.done = false
          publishPlayback()
          if (!(playErr instanceof DOMException && playErr.name === 'NotAllowedError')) {
            setError('Could not play the generated audio response.')
          }
        }
      }
    },
    [ensurePlaybackAnalyser, publishPlayback, revokeCurrentAudioUrl, setPhase],
  )

  const replaySpeech = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !audioUrlRef.current) return
    ensurePlaybackAnalyser(audio)
    speech.current.done = false
    speech.current.elapsed = 0
    audio.currentTime = 0
    setPhase('speaking')
    publishPlayback()
    audio.play().catch(() => {
      speech.current.playing = false
      publishPlayback()
    })
  }, [ensurePlaybackAnalyser, publishPlayback, setPhase])

  const toggleSpeech = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !audioUrlRef.current) return
    const s = speech.current
    if (s.done || audio.ended) {
      replaySpeech()
      return
    }
    ensurePlaybackAnalyser(audio)
    if (audio.paused) {
      setPhase('speaking')
      audio.play().catch(() => {
        s.playing = false
        publishPlayback()
      })
    } else {
      audio.pause()
    }
  }, [ensurePlaybackAnalyser, publishPlayback, replaySpeech, setPhase])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const syncMetadata = () => {
      const s = speech.current
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        s.duration = audio.duration
      }
      publishPlayback()
    }

    const onTimeUpdate = () => {
      const s = speech.current
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        s.duration = audio.duration
      }
      s.elapsed = audio.currentTime
      publishPlayback()
    }

    const onPlay = () => {
      const s = speech.current
      s.playing = true
      s.done = false
      if (phaseRef.current !== 'listening' && phaseRef.current !== 'thinking') {
        setPhase('speaking')
      }
      publishPlayback()
    }

    const onPause = () => {
      const s = speech.current
      s.playing = false
      if (!audio.ended) {
        s.elapsed = audio.currentTime
        publishPlayback()
      }
    }

    const onEnded = () => {
      const s = speech.current
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        s.duration = audio.duration
      }
      s.elapsed = s.duration
      s.playing = false
      s.done = true
      publishPlayback()
      if (phaseRef.current === 'speaking') {
        setPhase('idle')
      }
    }

    const onError = () => {
      if (!audioUrlRef.current) return
      const s = speech.current
      s.playing = false
      s.done = true
      publishPlayback()
      setError('Failed to decode the generated audio response.')
      if (phaseRef.current === 'speaking') {
        setPhase('idle')
      }
    }

    audio.addEventListener('loadedmetadata', syncMetadata)
    audio.addEventListener('durationchange', syncMetadata)
    audio.addEventListener('timeupdate', onTimeUpdate)
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)

    return () => {
      audio.removeEventListener('loadedmetadata', syncMetadata)
      audio.removeEventListener('durationchange', syncMetadata)
      audio.removeEventListener('timeupdate', onTimeUpdate)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
    }
  }, [publishPlayback, setPhase])

  /* ---------- Amplitude analysis (Mic & Playback) ---------- */

  function readAnalyserAmplitude(analyser: AnalyserNode | null, data: Float32Array<ArrayBuffer> | null, gain: number): number {
    if (!analyser || !data) return 0
    analyser.getFloatTimeDomainData(data)
    let sum = 0
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i]
    return Math.min(1, Math.sqrt(sum / data.length) * gain)
  }

  /* ---------- Microphone & Voice API ---------- */

  const releaseMicResources = useCallback((preserveCancelled = false) => {
    const m = mic.current
    if (m.recorder && m.recorder.state !== 'inactive') {
      m.recorder.onstop = null
      m.recorder.ondataavailable = null
      m.recorder.onerror = null
      try {
        m.recorder.stop()
      } catch { }
    }
    m.stream?.getTracks().forEach((track) => track.stop())
    m.ctx?.close().catch(() => { })
    mic.current = {
      stream: null,
      recorder: null,
      chunks: [],
      ctx: null,
      analyser: null,
      data: null,
      cancelled: preserveCancelled ? m.cancelled : false,
    }
  }, [])

  const cancelOngoingVoiceActivity = useCallback(() => {
    voiceSessionTokenRef.current += 1
    micRequestIdRef.current += 1
    mic.current.cancelled = true
    releaseMicResources(true)
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    clearPlaybackState()
    setLiveText('')
    setPhase('idle')
  }, [clearPlaybackState, releaseMicResources, setPhase])

  const fetchConversations = useCallback(async () => {
    listAbortControllerRef.current?.abort()
    const controller = new AbortController()
    listAbortControllerRef.current = controller
    const requestId = ++listRequestIdRef.current

    setIsLoadingConversations(true)

    try {
      const response = await fetch(`${API_BASE_URL}/api/conversations/`, {
        signal: controller.signal,
      })

      if (!response.ok) {
        let detail = `Failed to load conversations. Server returned ${response.status}.`
        try {
          const payload = (await response.json()) as { detail?: string }
          if (payload?.detail) detail = payload.detail
        } catch { }
        throw new Error(detail)
      }

      const data = (await response.json()) as Partial<ConversationListResponse>

      if (!mountedRef.current || controller.signal.aborted || requestId !== listRequestIdRef.current) {
        return
      }

      setConversations(Array.isArray(data.conversations) ? data.conversations : [])
    } catch (err) {
      if (!mountedRef.current || (err instanceof DOMException && err.name === 'AbortError')) {
        return
      }
      if (requestId !== listRequestIdRef.current) return
      const message =
        err instanceof TypeError
          ? 'Unable to load conversation history. Please ensure FastAPI is running.'
          : err instanceof Error
            ? err.message
            : 'Failed to load conversations.'
      setError(message)
    } finally {
      if (mountedRef.current && requestId === listRequestIdRef.current) {
        setIsLoadingConversations(false)
      }
      if (listAbortControllerRef.current === controller) {
        listAbortControllerRef.current = null
      }
    }
  }, [])

  const startNewConversation = useCallback(() => {
    conversationChangeTokenRef.current += 1
    switchRequestIdRef.current += 1
    switchAbortControllerRef.current?.abort()
    switchAbortControllerRef.current = null

    setIsSwitchingConversation(false)
    setIsRestoringConversation(false)
    cancelOngoingVoiceActivity()

    setExchanges([])
    conversationIdRef.current = null
    setActiveConversationId(null)

    try {
      window.localStorage.removeItem(ACTIVE_CONVERSATION_KEY)
    } catch {
      // Ignore storage errors.
    }

    setError(null)
  }, [cancelOngoingVoiceActivity])

  const switchConversation = useCallback(
    async (conversationId: string) => {
      conversationChangeTokenRef.current += 1
      switchAbortControllerRef.current?.abort()
      const controller = new AbortController()
      switchAbortControllerRef.current = controller
      const requestId = ++switchRequestIdRef.current

      setIsRestoringConversation(false)
      setIsSwitchingConversation(true)
      cancelOngoingVoiceActivity()
      setError(null)

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/conversations/${encodeURIComponent(conversationId)}`,
          { signal: controller.signal }
        )

        if (!mountedRef.current || controller.signal.aborted || requestId !== switchRequestIdRef.current) {
          return
        }

        if (response.status === 404) {
          void fetchConversations()
          throw new Error('Conversation not found.')
        }

        if (!response.ok) {
          let detail = `Could not load conversation. Server returned ${response.status}.`
          try {
            const payload = (await response.json()) as { detail?: string }
            if (payload?.detail) detail = payload.detail
          } catch { }
          throw new Error(detail)
        }

        const conversation = (await response.json()) as ConversationDetails

        if (!mountedRef.current || controller.signal.aborted || requestId !== switchRequestIdRef.current) {
          return
        }

        const resolvedId = conversation.id || conversationId
        conversationIdRef.current = resolvedId
        setActiveConversationId(resolvedId)

        try {
          window.localStorage.setItem(ACTIVE_CONVERSATION_KEY, resolvedId)
        } catch {
          // Conversation still works for this session if storage is unavailable.
        }

        const restoredExchanges = mapMessagesToExchanges(conversation.messages)
        setExchanges(restoredExchanges)

        const highestMessageId = conversation.messages.reduce(
          (highest, message) => Math.max(highest, message.id),
          0
        )
        exchangeId.current = Math.max(exchangeId.current, highestMessageId)
      } catch (err) {
        if (!mountedRef.current || (err instanceof DOMException && err.name === 'AbortError')) {
          return
        }
        if (requestId !== switchRequestIdRef.current) return
        const message =
          err instanceof TypeError
            ? 'Unable to reach the server while switching conversations.'
            : err instanceof Error
              ? err.message
              : 'Failed to switch conversation.'
        setError(message)
      } finally {
        if (mountedRef.current && requestId === switchRequestIdRef.current) {
          setIsSwitchingConversation(false)
        }
        if (switchAbortControllerRef.current === controller) {
          switchAbortControllerRef.current = null
        }
      }
    },
    [cancelOngoingVoiceActivity, fetchConversations],
  )

  const deleteConversation = useCallback(
    async (conversationId: string) => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/conversations/${encodeURIComponent(conversationId)}`,
          { method: 'DELETE' }
        )

        if (!mountedRef.current) return

        if (response.status === 404) {
          if (conversationIdRef.current === conversationId) {
            startNewConversation()
          }
          setError('Conversation not found.')
          void fetchConversations()
          return
        }

        if (!response.ok) {
          let detail = `Failed to delete conversation. Server returned ${response.status}.`
          try {
            const payload = (await response.json()) as { detail?: string }
            if (payload?.detail) detail = payload.detail
          } catch { }
          throw new Error(detail)
        }

        if (conversationIdRef.current === conversationId) {
          startNewConversation()
        }

        await fetchConversations()
      } catch (err) {
        if (!mountedRef.current) return
        const message =
          err instanceof TypeError
            ? 'Unable to delete conversation. Please ensure FastAPI is running.'
            : err instanceof Error
              ? err.message
              : 'Failed to delete conversation.'
        setError(message)
      }
    },
    [fetchConversations, startNewConversation],
  )

  const sendAudioToBackend = useCallback(
    async (blob: Blob) => {
      abortControllerRef.current?.abort()
      const controller = new AbortController()
      abortControllerRef.current = controller
      const sessionToken = voiceSessionTokenRef.current

      const pendingId = ++exchangeId.current

      try {
        const formData = new FormData()
        const filename = filenameForMime(blob.type || 'audio/webm')

        formData.append('audio', blob, filename)

        // Continue the existing conversation if an ID is available.
        if (conversationIdRef.current) {
          formData.append('conversation_id', conversationIdRef.current)
        }

        const response = await fetch(`${API_BASE_URL}/api/voice/`, {
          method: 'POST',
          body: formData,
          signal: controller.signal,
        })

        if (!mountedRef.current || controller.signal.aborted || sessionToken !== voiceSessionTokenRef.current) {
          return
        }

        if (!response.ok) {
          let detail = `Server returned status ${response.status}.`
          try {
            const payload = (await response.json()) as { detail?: string }
            if (payload?.detail) detail = payload.detail
          } catch { }
          throw new Error(detail)
        }

        const transcription = decodeHeaderValue(
          response.headers.get('X-Transcription')
        ).trim()

        const assistantResponse = decodeHeaderValue(
          response.headers.get('X-Assistant-Response')
        ).trim()

        const returnedConversationId = response.headers.get('X-Conversation-Id')

        const responseAudioBlob = await response.blob()

        if (!mountedRef.current || controller.signal.aborted || sessionToken !== voiceSessionTokenRef.current) {
          return
        }

        if (!responseAudioBlob || responseAudioBlob.size === 0) {
          throw new Error('Received empty audio from the voice assistant.')
        }

        // Commit returned conversation ID and exchange only after validating request currency.
        if (returnedConversationId) {
          conversationIdRef.current = returnedConversationId
          setActiveConversationId(returnedConversationId)

          try {
            window.localStorage.setItem(
              ACTIVE_CONVERSATION_KEY,
              returnedConversationId
            )
          } catch {
            // Conversation still works for this session if storage is unavailable.
          }
        }

        setExchanges((prev) => [
          ...prev,
          {
            id: pendingId,
            said: transcription || '(Voice message)',
            reply: assistantResponse || null,
          },
        ])

        void fetchConversations()

        await startAudioPlayback(assistantResponse, responseAudioBlob)
      } catch (err) {
        if (
          !mountedRef.current ||
          sessionToken !== voiceSessionTokenRef.current ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return
        }
        const message =
          err instanceof TypeError
            ? 'Unable to reach the voice backend. Please ensure FastAPI is running.'
            : err instanceof Error
              ? err.message
              : 'Something went wrong while processing your voice request.'
        setError(message)
        setPhase('idle')
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null
        }
      }
    },
    [fetchConversations, setPhase, startAudioPlayback],
  )

  const startListening = useCallback(async () => {
    if (isRestoringConversation || isSwitchingConversation) return

    setError(null)
    stopSpeech()
    if (audioRef.current) {
      ensurePlaybackAnalyser(audioRef.current)
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Audio recording is not supported in this browser.')
      setPhase('idle')
      return
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('MediaRecorder is not supported in this browser.')
      setPhase('idle')
      return
    }

    const micRequestId = ++micRequestIdRef.current
    mic.current.cancelled = false
    setPhase('listening')
    waterRef.current?.droplet()

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      if (!mountedRef.current || micRequestId !== micRequestIdRef.current || mic.current.cancelled) return
      setError(describeMicError(err))
      setPhase('idle')
      return
    }

    if (
      !mountedRef.current ||
      micRequestId !== micRequestIdRef.current ||
      phaseRef.current !== 'listening' ||
      mic.current.cancelled
    ) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    let ctx: AudioContext | null = null
    let analyser: AnalyserNode | null = null
    let data: Float32Array<ArrayBuffer> | null = null

    try {
      const Ctx = getAudioContextCtor()
      if (Ctx) {
        ctx = new Ctx()
        analyser = ctx.createAnalyser()
        analyser.fftSize = 1024
        ctx.createMediaStreamSource(stream).connect(analyser)
        data = new Float32Array(analyser.fftSize)
      }
    } catch {
      ctx?.close().catch(() => { })
      ctx = null
      analyser = null
      data = null
    }

    let recorder: MediaRecorder
    try {
      const mimeType = pickSupportedMimeType()
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
    } catch {
      stream.getTracks().forEach((track) => track.stop())
      ctx?.close().catch(() => { })
      setError('Failed to initialize audio recorder.')
      setPhase('idle')
      return
    }

    const chunks: BlobPart[] = []
    mic.current = { stream, recorder, chunks, ctx, analyser, data, cancelled: false }

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data)
      }
    }

    recorder.onerror = () => {
      releaseMicResources()
      if (!mountedRef.current) return
      setError('A microphone recording error occurred. Please try again.')
      setPhase('idle')
    }

    recorder.onstop = () => {
      const wasCancelled = mic.current.cancelled
      const recorderMime = recorder.mimeType || 'audio/webm'
      const recordedChunks = [...chunks]

      stream.getTracks().forEach((track) => track.stop())
      ctx?.close().catch(() => { })
      mic.current = {
        stream: null,
        recorder: null,
        chunks: [],
        ctx: null,
        analyser: null,
        data: null,
        cancelled: false,
      }

      if (!mountedRef.current || wasCancelled) return

      const blob = new Blob(recordedChunks, { type: recorderMime })
      if (blob.size === 0) {
        setError('No audio was captured. Please tap the leaf and try speaking again.')
        setPhase('idle')
        return
      }

      void sendAudioToBackend(blob)
    }

    try {
      recorder.start()
    } catch {
      releaseMicResources()
      setError('Could not start audio recording.')
      setPhase('idle')
    }
  }, [
    ensurePlaybackAnalyser,
    releaseMicResources,
    sendAudioToBackend,
    setPhase,
    stopSpeech,
    isRestoringConversation,
    isSwitchingConversation,
  ])
  const stopListening = useCallback(() => {
    if (phaseRef.current !== 'listening') return
    const m = mic.current
    if (!m.recorder || m.recorder.state === 'inactive') {
      micRequestIdRef.current += 1
      m.cancelled = true
      releaseMicResources(true)
      setPhase('idle')
      return
    }
    setPhase('thinking')
    try {
      m.recorder.stop()
    } catch {
      releaseMicResources()
      setError('Failed to finish recording. Please try again.')
      setPhase('idle')
    }
  }, [releaseMicResources, setPhase])

  const toggleListening = useCallback(() => {
    const current = phaseRef.current
    if (current === 'listening') {
      stopListening()
    } else if (current === 'idle' || current === 'speaking') {
      void startListening()
    }
  }, [startListening, stopListening])

  /* ---------- Frame loop & keyboard shortcuts ---------- */

  useEffect(() => {
    mountedRef.current = true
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
      if (current === 'listening') {
        raw = readAnalyserAmplitude(mic.current.analyser, mic.current.data, 7)
      } else if (current === 'speaking' && speech.current.playing) {
        raw = readAnalyserAmplitude(playbackAudio.current.analyser, playbackAudio.current.data, 4.5)
        const audio = audioRef.current
        if (audio && !audio.paused && !audio.ended) {
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            speech.current.duration = audio.duration
          }
          speech.current.elapsed = audio.currentTime
          publishPlayback()
        }
      }

      amp += (raw - amp) * (raw > amp ? 0.3 : 0.06)
      leafRef.current?.style.setProperty('--amp', amp.toFixed(3))
      waterRef.current?.frame({
        time,
        dt,
        amp,
        phase: current,
        speechPlaying: speech.current.playing,
      })

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement) && !e.repeat) {
        e.preventDefault()
        toggleListening()
      }
      if (e.key === 'Escape' && phaseRef.current === 'listening') {
        stopListening()
      }
    }
    window.addEventListener('keydown', onKey)

    return () => {
      mountedRef.current = false
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      micRequestIdRef.current += 1
      mic.current.cancelled = true
      releaseMicResources(true)
      abortControllerRef.current?.abort()
      listAbortControllerRef.current?.abort()
      switchAbortControllerRef.current?.abort()
      const audio = audioRef.current
      if (audio) {
        audio.pause()
        audio.removeAttribute('src')
        audio.load()
      }
      revokeCurrentAudioUrl()
      playbackAudio.current.ctx?.close().catch(() => { })
    }
  }, [publishPlayback, releaseMicResources, revokeCurrentAudioUrl, stopListening, toggleListening])

  useEffect(() => {
    void fetchConversations()
  }, [fetchConversations])

  return {
    phase,
    promptOverride,
    liveText,
    exchanges,
    conversations,
    isLoadingConversations,
    isSwitchingConversation,
    activeConversationId,
    isRestoringConversation,
    playback,
    error,
    clearError,
    waterRef,
    leafRef,
    audioRef,
    toggleListening,
    stopListening,
    toggleSpeech,
    replaySpeech,
    fetchConversations,
    switchConversation,
    startNewConversation,
    deleteConversation,
  }
}
