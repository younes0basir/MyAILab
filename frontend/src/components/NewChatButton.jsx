import { Plus } from 'lucide-react'
import { SidebarTooltip } from './SidebarTooltip.jsx'

export function NewChatButton({ collapsed, onClick }) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-label="New chat"
      className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-accent text-sm font-medium text-accent-ink shadow-[0_1px_2px_rgba(32,33,36,0.08)] transition-[background-color,transform] duration-200 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-[0.98] ${collapsed ? 'w-11 justify-center' : 'w-full px-3'}`}
    >
      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>New chat</span>}
    </button>
  )

  if (!collapsed) return button
  return <SidebarTooltip label="New chat">{button}</SidebarTooltip>
}
