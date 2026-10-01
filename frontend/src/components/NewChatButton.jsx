import { Plus } from 'lucide-react'

export function NewChatButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent text-sm font-medium text-accent-ink transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      New Chat
    </button>
  )
}
