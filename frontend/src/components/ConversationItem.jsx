import { MoreHorizontal, Pin } from 'lucide-react'

export function ConversationItem({
  conversation,
  active,
  showPin,
  menuOpen,
  renaming,
  draft,
  onDraft,
  onCommit,
  onCancel,
  onSelect,
  onOpenMenu,
}) {
  return (
    <li>
      {renaming ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            onCommit(conversation.id)
          }}
        >
          <input
            autoFocus
            value={draft}
            aria-label="Conversation title"
            onChange={(event) => onDraft(event.target.value)}
            onBlur={() => onCommit(conversation.id)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation()
                onCancel()
              }
            }}
            className="h-10 w-full rounded-lg border border-[var(--sidebar-line)] bg-[var(--sidebar-bg)] px-2 text-sm text-[var(--sidebar-ink)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]"
          />
        </form>
      ) : (
        <div className={`group flex h-10 items-center gap-1 rounded-[10px] px-2 transition-colors duration-200 ${active ? 'bg-[var(--sidebar-active)]' : 'hover:bg-[var(--sidebar-hover)]'}`}>
          {showPin ? <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--sidebar-muted)]" aria-hidden="true" /> : null}
          <button
            type="button"
            data-conversation
            onClick={() => onSelect(conversation.id)}
            aria-current={active ? 'true' : undefined}
            title={conversation.title}
            className="min-w-0 flex-1 cursor-pointer truncate text-left text-sm text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]"
          >
            {conversation.title}
          </button>
          <button
            type="button"
            data-open={menuOpen ? 'true' : 'false'}
            aria-label={`Actions for ${conversation.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={(event) => onOpenMenu(event, conversation.id)}
            className="sidebar-more inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--sidebar-muted)] transition-opacity duration-150 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:opacity-100"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </li>
  )
}
