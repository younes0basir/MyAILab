import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { groupConversations } from '../lib/groupConversations.js'
import { ConversationContextMenu } from './ConversationContextMenu.jsx'
import { ConversationGroup } from './ConversationGroup.jsx'
import { ConversationItem } from './ConversationItem.jsx'
import { placeMenu } from './Menu.jsx'
import { PinnedChats } from './PinnedChats.jsx'

export function ConversationList({
  conversations,
  activeId,
  hasQuery,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
  onShare,
  canPin,
  onPinCurrent,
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
    setMenu({ id, ...placeMenu(rect, 5) })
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

  function cancelRenameNow() {
    cancelRename.current = true
    setRenamingId(null)
  }

  function onListKeyDown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const items = [...event.currentTarget.querySelectorAll('[data-conversation]')]
    const index = items.indexOf(document.activeElement)
    if (index === -1) return
    event.preventDefault()
    const next = event.key === 'ArrowDown' ? items[index + 1] : items[index - 1]
    next?.focus()
  }

  const selected = conversations.find((conversation) => conversation.id === menu?.id)
  const showPinned = !hasQuery || grouped.pinned.length > 0

  function renderItem(conversation, showPin) {
    return (
      <ConversationItem
        key={conversation.id}
        conversation={conversation}
        active={conversation.id === activeId}
        showPin={showPin}
        menuOpen={menu?.id === conversation.id}
        renaming={renamingId === conversation.id}
        draft={draft}
        onDraft={setDraft}
        onCommit={commitRename}
        onCancel={cancelRenameNow}
        onSelect={onSelect}
        onOpenMenu={openMenu}
      />
    )
  }

  if (conversations.length === 0) {
    return (
      <p className="px-3 py-6 text-center text-sm text-[var(--sidebar-muted)]">
        {hasQuery ? 'No conversations found' : 'No conversations yet'}
      </p>
    )
  }

  return (
    <div onKeyDown={onListKeyDown}>
      {showPinned ? (
        <PinnedChats
          canPin={canPin}
          onPinCurrent={onPinCurrent}
        >
          {grouped.pinned.map((conversation) => renderItem(conversation, true))}
        </PinnedChats>
      ) : null}
      {grouped.groups.map((group) => (
        <ConversationGroup key={group.id} label={group.label}>
          {group.items.map((conversation) => renderItem(conversation, false))}
        </ConversationGroup>
      ))}
      <ConversationContextMenu
        conversation={selected}
        position={menu}
        onClose={closeMenu}
        triggerRef={triggerRef}
        onRename={startRename}
        onTogglePin={onTogglePin}
        onShare={onShare}
        onDelete={onDelete}
      />
    </div>
  )
}
