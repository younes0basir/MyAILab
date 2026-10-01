import { useCallback, useEffect, useRef, useState } from 'react'

export function useSpeechInput({ onText, onUnsupported, onError }) {
  const [listening, setListening] = useState(false)
  const recRef = useRef(null)
  const baseRef = useRef('')
  const callbacks = useRef({ onText, onUnsupported, onError })
  callbacks.current = { onText, onUnsupported, onError }

  const stop = useCallback(() => {
    recRef.current?.stop()
  }, [])

  const toggle = useCallback((currentText) => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!Recognition) {
      callbacks.current.onUnsupported?.()
      return
    }

    if (recRef.current) {
      recRef.current.stop()
      return
    }

    const recognition = new Recognition()
    baseRef.current = currentText.trim()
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
      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed' ||
        event.error === 'audio-capture'
      ) {
        callbacks.current.onError?.()
      }
    }

    recognition.onend = () => {
      setListening(false)
      recRef.current = null
    }

    recRef.current = recognition
    setListening(true)
    try {
      recognition.start()
    } catch {
      setListening(false)
      recRef.current = null
      callbacks.current.onError?.()
    }
  }, [])

  useEffect(() => () => {
    recRef.current?.abort?.()
    recRef.current?.stop?.()
  }, [])

  return { listening, toggle, stop }
}
