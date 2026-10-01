import { Plus } from 'lucide-react'
import { SidebarTooltip } from './SidebarTooltip.jsx'

export function NewChatButton({ collapsed, onClick }) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-label="New chat"
      className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--sidebar-line)] text-sm font-medium text-[var(--sidebar-ink)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)] ${collapsed ? 'w-11 justify-center' : 'w-full px-3'}`}
    >
      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>New chat</span>}
    </button>
  )

  if (!collapsed) return button
  return <SidebarTooltip label="New chat">{button}</SidebarTooltip>
}
