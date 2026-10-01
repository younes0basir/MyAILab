import { Plus } from 'lucide-react'

export function PinnedChats({ canPin, onPinCurrent, children }) {
  return (
    <section>
      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <h2 className="text-[11px] font-medium tracking-[0.14em] text-[var(--sidebar-muted)] uppercase">Pinned</h2>
        <button
          type="button"
          aria-label="Pin current chat"
          title={canPin ? 'Pin current chat' : 'Current chat is already pinned'}
          disabled={!canPin}
          onClick={onPinCurrent}
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--sidebar-muted)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)] disabled:cursor-default disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <ul className="space-y-0.5 px-2">{children}</ul>
    </section>
  )
}
