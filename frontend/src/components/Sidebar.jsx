import { useMemo, useState } from 'react'
import { Moon, Sun, X } from 'lucide-react'
import { iconButtonClass } from '../lib/styles.js'
import { ConversationList } from './ConversationList.jsx'
import { NewChatButton } from './NewChatButton.jsx'
import { SearchConversations } from './SearchConversations.jsx'

function LogoMark() {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-ink" aria-hidden="true">
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
        <path d="M8 1.2 9.35 6.65 14.8 8 9.35 9.35 8 14.8 6.65 9.35 1.2 8 6.65 6.65 8 1.2Z" />
      </svg>
    </span>
  )
}

export function Sidebar({
  conversations,
  activeId,
  mobileOpen,
  desktopOpen,
  isDesktop,
  onClose,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
  isDark,
  onToggleTheme,
}) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return conversations
    return conversations.filter((conversation) => conversation.title.toLowerCase().includes(needle))
  }, [conversations, query])
  const concealed = isDesktop ? !desktopOpen : !mobileOpen

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-ink/30 md:hidden"
          onClick={onClose}
        />
      ) : null}
      <aside
        id="sidebar"
        aria-label="Sidebar"
        inert={concealed ? true : undefined}
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(86vw,320px)] shrink-0 flex-col overflow-hidden border-r border-line bg-sidebar transition-[transform,width] duration-200 ease-out md:static md:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} ${desktopOpen ? 'md:w-[280px]' : 'md:w-0 md:border-r-0'}`}
      >
        <div className="flex items-center gap-2.5 px-3 pt-3">
          <LogoMark />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight">MyAILab</p>
            <p className="truncate text-[11px] text-muted">Chat, images, video</p>
          </div>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={onClose}
            className={`${iconButtonClass} ml-auto md:hidden`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-3 pt-3">
          <NewChatButton onClick={onNewChat} />
        </div>
        <div className="px-3 pt-2">
          <SearchConversations value={query} onChange={setQuery} />
        </div>

        <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
          <ConversationList
            conversations={filtered}
            activeId={activeId}
            hasQuery={query.trim().length > 0}
            onSelect={onSelect}
            onRename={onRename}
            onDelete={onDelete}
            onTogglePin={onTogglePin}
          />
        </nav>

        <div className="border-t border-line p-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl px-2.5 text-sm transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            {isDark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </aside>
    </>
  )
}
