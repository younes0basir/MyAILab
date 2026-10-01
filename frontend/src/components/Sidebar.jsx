import { useEffect, useMemo, useRef, useState } from 'react'
import { ConversationList } from './ConversationList.jsx'
import { NewChatButton } from './NewChatButton.jsx'
import { SearchChats } from './SearchChats.jsx'
import { SidebarFooter } from './SidebarFooter.jsx'
import { SidebarHeader } from './SidebarHeader.jsx'

export function Sidebar({
  conversations,
  activeId,
  mobileOpen,
  desktopOpen,
  isDesktop,
  onClose,
  onExpand,
  onToggleCollapse,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
  onShare,
  isDark,
  onToggleTheme,
}) {
  const [query, setQuery] = useState('')
  const searchRef = useRef(null)
  const pendingFocus = useRef(false)
  const collapsed = isDesktop && !desktopOpen
  const concealed = !isDesktop && !mobileOpen
  const activeConversation = conversations.find((conversation) => conversation.id === activeId)
  const canPin = Boolean(activeConversation && !activeConversation.pinned)
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return conversations
    return conversations.filter((conversation) => conversation.title.toLowerCase().includes(needle))
  }, [conversations, query])

  function focusSearch() {
    if (collapsed || concealed) {
      pendingFocus.current = true
      onExpand()
      return
    }
    searchRef.current?.focus()
  }

  const focusSearchRef = useRef(focusSearch)
  focusSearchRef.current = focusSearch

  useEffect(() => {
    if ((collapsed || concealed) || !pendingFocus.current) return
    pendingFocus.current = false
    searchRef.current?.focus()
  }, [collapsed, concealed])

  useEffect(() => {
    function onKeyDown(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      focusSearchRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={onClose}
        />
      ) : null}
      <aside
        id="sidebar"
        aria-label="Sidebar"
        inert={concealed ? true : undefined}
        className={`sidebar-shell fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(88vw,300px)] shrink-0 flex-col overflow-hidden border-r transition-[transform,width] duration-200 ease-out md:static md:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} ${collapsed ? 'md:w-[68px]' : 'md:w-[288px]'}`}
      >
        <SidebarHeader
          collapsed={collapsed}
          isDesktop={isDesktop}
          onToggleCollapse={onToggleCollapse}
          onClose={onClose}
        />
        <div className={`shrink-0 px-2 ${collapsed ? 'flex justify-center' : ''}`}>
          <NewChatButton collapsed={collapsed} onClick={onNewChat} />
        </div>
        <div className="shrink-0 px-2 pt-2">
          <SearchChats
            value={query}
            onChange={setQuery}
            collapsed={collapsed}
            onExpand={focusSearch}
            inputRef={searchRef}
          />
        </div>
        <nav aria-label="Conversations" className="sidebar-scroll min-h-0 flex-1 overflow-y-auto pb-2">
          {collapsed ? null : (
            <ConversationList
              conversations={filtered}
              activeId={activeId}
              hasQuery={query.trim().length > 0}
              onSelect={onSelect}
              onRename={onRename}
              onDelete={onDelete}
              onTogglePin={onTogglePin}
              onShare={onShare}
              canPin={canPin}
              onPinCurrent={() => {
                if (canPin) onTogglePin(activeId)
              }}
            />
          )}
        </nav>
        <SidebarFooter collapsed={collapsed} isDark={isDark} onToggleTheme={onToggleTheme} />
      </aside>
    </>
  )
}
