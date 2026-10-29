import { PanelLeft, X } from 'lucide-react'
import { SidebarTooltip } from './SidebarTooltip.jsx'

function LogoMark() {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-accent text-accent-ink" aria-hidden="true">
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
        <path d="M8 1.2 9.35 6.65 14.8 8 9.35 9.35 8 14.8 6.65 9.35 1.2 8 6.65 6.65 8 1.2Z" />
      </svg>
    </span>
  )
}

export function SidebarHeader({ collapsed, isDesktop, onToggleCollapse, onClose }) {
  const collapseLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'

  return (
    <div className={`flex shrink-0 items-center gap-2.5 px-2.5 py-2.5 ${collapsed ? 'flex-col px-0' : ''}`}>
      <LogoMark />
      {collapsed ? null : (
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-none font-semibold tracking-[-0.05em] text-[var(--sidebar-ink)] [font-family:'Clash_Display','Satoshi',sans-serif]">MyAILab</p>
          <p className="mt-1 truncate text-[11px] leading-none text-[var(--sidebar-muted)]">Chat, images, video</p>
        </div>
      )}
      {isDesktop ? (
        <SidebarTooltip label={collapseLabel}>
          <button
            type="button"
            aria-label={collapseLabel}
            aria-expanded={!collapsed}
            aria-controls="sidebar"
            onClick={onToggleCollapse}
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--sidebar-muted)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </SidebarTooltip>
      ) : (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onClose}
          className="ml-auto inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[var(--sidebar-muted)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
