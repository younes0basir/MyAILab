import { memo } from 'react'
import { Menu, Share } from 'lucide-react'
import { iconButtonClass } from '../lib/styles.js'

export const ChatHeader = memo(function ChatHeader({ onToggleSidebar, sidebarLabel, onShare }) {
  return (
    <header className="acrylic-panel relative z-10 flex h-14 shrink-0 items-center gap-1 border-b border-line px-2 sm:px-3">
      <button
        type="button"
        aria-label={sidebarLabel}
        aria-controls="sidebar"
        onClick={onToggleSidebar}
        className={iconButtonClass}
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={onShare}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm text-muted transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Share className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Share</span>
        </button>
      </div>
    </header>
  )
})
