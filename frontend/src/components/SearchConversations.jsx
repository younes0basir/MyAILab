import { Search, X } from 'lucide-react'

export function SearchConversations({ value, onChange }) {
  return (
    <label className="relative block">
      <span className="sr-only">Search conversations</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search chats"
        autoComplete="off"
        spellCheck={false}
        className="h-10 w-full rounded-xl border border-transparent bg-surface pr-9 pl-9 text-sm outline-none transition duration-150 placeholder:text-muted focus:border-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:text-ink"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </label>
  )
}
