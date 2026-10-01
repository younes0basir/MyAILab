import { Mic } from 'lucide-react'
import { iconButtonClass } from '../lib/styles.js'

export function VoiceButton({ listening, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={listening}
      aria-label={listening ? 'Stop voice input' : 'Voice input'}
      className={`${iconButtonClass} h-10 w-10 ${listening ? 'bg-hover text-ink' : ''}`}
    >
      <Mic className={`h-4 w-4 ${listening ? 'animate-pulse' : ''}`} aria-hidden="true" />
    </button>
  )
}
