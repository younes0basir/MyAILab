import { useCallback, useEffect, useRef, useState } from 'react'
import { transcribeSpeech } from '../lib/transcribeSpeech.js'
import { blobToWavFile } from '../lib/wav.js'

const MAX_RECORD_MS = 45_000
const FALLBACK_ERRORS = new Set([
  'network',
  'service-not-allowed',
  'language-not-supported',
  'bad-grammar',
])

function speechErrorMessage(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked'
    case 'audio-capture':
      return 'No microphone was found'
    case 'no-speech':
      return 'No speech was detected'
    case 'network':
      return 'Voice input failed in this browser'
    case 'aborted':
      return ''
    default: {
      const unexpected = code
      return unexpected ? `Voice input failed (${unexpected})` : 'Voice input failed'
    }
  }
}

async function prefersRecorder() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    return false
  }
  try {
    if (navigator.brave?.isBrave && (await navigator.brave.isBrave())) return true
  } catch {
    // Brave detection is optional.
  }
  return /Brave/i.test(navigator.userAgent)
}

function recorderMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return ''
  }
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || ''
}

export function useSpeechInput({ onText, onUnsupported, onError }) {
  const [listening, setListening] = useState(false)
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const recRef = useRef(null)
  const mediaRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(0)
  const baseRef = useRef('')
  const fallbackRef = useRef(false)
  const callbacks = useRef({ onText, onUnsupported, onError })
  callbacks.current = { onText, onUnsupported, onError }

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const clearTimer = useCallback(() => {
    window.clearTimeout(timerRef.current)
    timerRef.current = 0
  }, [])

  const finishRecording = useCallback(async () => {
    const chunks = chunksRef.current
    chunksRef.current = []
    mediaRef.current = null
    clearTimer()
    stopTracks()
    setRecording(false)

    const blob = new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' })
    if (!blob.size) {
      callbacks.current.onError?.('No speech was recorded')
      return
    }

    setTranscribing(true)
    try {
      const wav = await blobToWavFile(blob)
      const spoken = await transcribeSpeech(wav)
      const base = baseRef.current
      callbacks.current.onText(base ? `${base} ${spoken}` : spoken)
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : 'Could not transcribe that recording'
      callbacks.current.onError?.(message)
    } finally {
      setTranscribing(false)
    }
  }, [clearTimer, stopTracks])

  const startRecorder = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      callbacks.current.onUnsupported?.()
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = recorderMimeType()
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        clearTimer()
        stopTracks()
        mediaRef.current = null
        setRecording(false)
        callbacks.current.onError?.('Recording failed')
      }
      recorder.onstop = () => {
        void finishRecording()
      }
      mediaRef.current = recorder
      setListening(false)
      setRecording(true)
      recorder.start()
      timerRef.current = window.setTimeout(() => {
        if (mediaRef.current?.state === 'recording') mediaRef.current.stop()
      }, MAX_RECORD_MS)
    } catch (err) {
      stopTracks()
      setRecording(false)
      const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : ''
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        callbacks.current.onError?.('Microphone access was blocked')
        return
      }
      if (name === 'NotFoundError') {
        callbacks.current.onError?.('No microphone was found')
        return
      }
      callbacks.current.onError?.('Could not start the microphone')
    }
  }, [clearTimer, finishRecording, stopTracks])

  const stop = useCallback(() => {
    recRef.current?.stop()
    if (mediaRef.current?.state === 'recording') {
      mediaRef.current.stop()
    }
  }, [])

  const toggle = useCallback((currentText) => {
    if (transcribing) return

    if (mediaRef.current) {
      stop()
      return
    }

    if (recRef.current) {
      recRef.current.stop()
      return
    }

    baseRef.current = currentText.trim()
    fallbackRef.current = false

    void (async () => {
      if (await prefersRecorder()) {
        await startRecorder()
        return
      }

      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
      if (!Recognition) {
        await startRecorder()
        return
      }

      const recognition = new Recognition()
      recognition.lang = navigator.language || 'en-US'
      recognition.interimResults = true
      recognition.continuous = false

      recognition.onresult = (event) => {
        let spoken = ''
        for (let index = 0; index < event.results.length; index += 1) {
          spoken += event.results[index][0].transcript
        }
        const base = baseRef.current
        callbacks.current.onText(base ? `${base} ${spoken}` : spoken)
      }

      recognition.onerror = (event) => {
        const code = typeof event.error === 'string' ? event.error : ''
        if (FALLBACK_ERRORS.has(code)) {
          fallbackRef.current = true
          recRef.current = null
          setListening(false)
          void startRecorder()
          return
        }
        const message = speechErrorMessage(code)
        if (message) callbacks.current.onError?.(message)
      }

      recognition.onend = () => {
        recRef.current = null
        if (!fallbackRef.current) setListening(false)
      }

      recRef.current = recognition
      setListening(true)
      try {
        recognition.start()
      } catch {
        recRef.current = null
        setListening(false)
        void startRecorder()
      }
    })()
  }, [startRecorder, stop, transcribing])

  useEffect(() => () => {
    recRef.current?.abort?.()
    recRef.current?.stop?.()
    if (mediaRef.current?.state === 'recording') mediaRef.current.stop()
    clearTimer()
    stopTracks()
  }, [clearTimer, stopTracks])

  return { listening, recording, transcribing, toggle, stop }
}
