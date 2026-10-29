import { ArrowUp, Square } from 'lucide-react'

export function SendButton({ disabled, generating, onStop }) {
  if (generating) {
    return (
      <button
        type="button"
        onClick={onStop}
        aria-label="Stop generating"
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-accent text-accent-ink transition-colors duration-200 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      </button>
    )
  }

  return (
    <button
      type="submit"
      disabled={disabled}
      aria-label="Send message"
      className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-accent text-accent-ink transition-[background-color,transform] duration-200 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-30"
    >
      <ArrowUp className="h-4 w-4" aria-hidden="true" />
    </button>
  )
}
