import { Mic } from 'lucide-react'

export function VoiceButton({ listening, disabled = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? 'Stop voice input' : 'Voice input'}
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-wait disabled:opacity-60 ${listening ? 'bg-hover text-ink' : ''}`}
    >
      <Mic className={`h-4 w-4 ${listening ? 'animate-pulse' : ''}`} aria-hidden="true" />
    </button>
  )
}
