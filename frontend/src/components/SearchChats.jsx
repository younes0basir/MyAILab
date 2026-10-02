import { Search, X } from 'lucide-react'
import { searchShortcutLabel } from '../lib/shortcut.js'
import { SidebarTooltip } from './SidebarTooltip.jsx'

export function SearchChats({ value, onChange, collapsed, onExpand, inputRef }) {
  if (collapsed) {
    return (
      <div className="flex justify-center">
        <SidebarTooltip label="Search chats">
          <button
            type="button"
            aria-label="Search chats"
            onClick={onExpand}
            className="inline-flex h-10 w-11 cursor-pointer items-center justify-center rounded-xl text-[var(--sidebar-muted)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </SidebarTooltip>
      </div>
    )
  }

  return (
    <label className="relative block">
      <span className="sr-only">Search conversations</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--sidebar-muted)]" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search chats"
        autoComplete="off"
        spellCheck={false}
        className="h-9 w-full rounded-xl border border-[var(--sidebar-line)] bg-[var(--sidebar-bg)] pr-16 pl-9 text-sm text-[var(--sidebar-ink)] transition duration-150 outline-none placeholder:text-[var(--sidebar-muted)] focus:border-[color-mix(in_srgb,var(--sidebar-ink)_35%,var(--sidebar-line))] focus:bg-[var(--sidebar-hover)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--sidebar-ink)_10%,transparent)]"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
          className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[var(--sidebar-muted)] hover:text-[var(--sidebar-ink)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-md border border-[var(--sidebar-line)] px-1.5 py-0.5 text-[10px] tracking-wide text-[var(--sidebar-muted)]">
          {searchShortcutLabel()}
        </kbd>
      )}
    </label>
  )
}
