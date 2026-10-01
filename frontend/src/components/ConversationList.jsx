import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MoreHorizontal, Pencil, Pin, PinOff, Trash2 } from 'lucide-react'
import { groupConversations } from '../lib/groupConversations.js'
import { Menu, MenuItem, placeMenu } from './Menu.jsx'

function ConversationRow({ conversation, active, onSelect, onOpenMenu }) {
  return (
    <div className={`group flex items-center gap-1 rounded-lg px-2 py-2 text-sm transition-colors duration-150 ${active ? 'bg-surface panel-shadow' : 'hover:bg-hover'}`}>
      {conversation.pinned ? <Pin className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" /> : null}
      <button
        type="button"
        onClick={() => onSelect(conversation.id)}
        aria-current={active ? 'true' : undefined}
        title={conversation.title}
        className="min-w-0 flex-1 cursor-pointer truncate text-left"
      >
        {conversation.title}
      </button>
      <button
        type="button"
        aria-label={`Actions for ${conversation.title}`}
        aria-haspopup="menu"
        onClick={(event) => onOpenMenu(event, conversation.id)}
        className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition-opacity duration-150 hover:bg-hover hover:text-ink focus-visible:opacity-100 ${active ? 'opacity-100' : 'opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100'}`}
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}

function Section({ label, children }) {
  return (
    <section>
      <h2 className="px-2 pt-4 pb-1 text-[11px] font-medium tracking-[0.08em] text-muted uppercase">{label}</h2>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  )
}

export function ConversationList({
  conversations,
  activeId,
  hasQuery,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
}) {
  const grouped = useMemo(() => groupConversations(conversations), [conversations])
  const [menu, setMenu] = useState(null)
  const [renamingId, setRenamingId] = useState(null)
  const [draft, setDraft] = useState('')
  const triggerRef = useRef(null)
  const cancelRename = useRef(false)
  const closeMenu = useCallback(() => setMenu(null), [])

  useEffect(() => {
    if (menu && !conversations.some((conversation) => conversation.id === menu.id)) {
      setMenu(null)
    }
  }, [conversations, menu])

  function openMenu(event, id) {
    triggerRef.current = event.currentTarget
    if (menu?.id === id) {
      setMenu(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setMenu({ id, ...placeMenu(rect, 3) })
  }

  function startRename(conversation) {
    setMenu(null)
    cancelRename.current = false
    setDraft(conversation.title)
    setRenamingId(conversation.id)
  }

  function commitRename(id) {
    if (cancelRename.current) {
      cancelRename.current = false
      return
    }
    setRenamingId(null)
    if (draft.trim()) onRename(id, draft)
  }

  const selected = conversations.find((conversation) => conversation.id === menu?.id)

  if (conversations.length === 0) {
    return (
      <p className="px-2 py-6 text-center text-sm text-muted">
        {hasQuery ? 'No conversations found' : 'No conversations yet'}
      </p>
    )
  }

  function renderItem(conversation) {
    const active = conversation.id === activeId
    if (renamingId === conversation.id) {
      return (
        <li key={conversation.id}>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              commitRename(conversation.id)
            }}
          >
            <input
              autoFocus
              value={draft}
              aria-label="Conversation title"
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => commitRename(conversation.id)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation()
                  cancelRename.current = true
                  setRenamingId(null)
                }
              }}
              className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            />
          </form>
        </li>
      )
    }

    return (
      <li key={conversation.id}>
        <ConversationRow
          conversation={conversation}
          active={active}
          onSelect={onSelect}
          onOpenMenu={openMenu}
        />
      </li>
    )
  }

  return (
    <div>
      {grouped.pinned.length > 0 ? (
        <Section label="Pinned">{grouped.pinned.map(renderItem)}</Section>
      ) : null}
      {grouped.groups.map((group) => (
        <Section key={group.id} label={group.label}>
          {group.items.map(renderItem)}
        </Section>
      ))}
      <Menu
        open={Boolean(selected)}
        onClose={closeMenu}
        x={menu?.left ?? 0}
        y={menu?.top ?? 0}
        triggerRef={triggerRef}
        label="Conversation actions"
      >
        {selected ? (
          <>
            <MenuItem icon={Pencil} onClick={() => startRename(selected)}>Rename</MenuItem>
            <MenuItem icon={selected.pinned ? PinOff : Pin} onClick={() => { onTogglePin(selected.id); setMenu(null) }}>
              {selected.pinned ? 'Unpin' : 'Pin'}
            </MenuItem>
            <MenuItem icon={Trash2} tone="danger" onClick={() => { onDelete(selected); setMenu(null) }}>
              Delete
            </MenuItem>
          </>
        ) : null}
      </Menu>
    </div>
  )
}
