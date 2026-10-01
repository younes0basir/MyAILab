import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Moon, Settings, Sun } from 'lucide-react'
import { searchShortcutLabel } from '../lib/shortcut.js'
import { SidebarTooltip } from './SidebarTooltip.jsx'
import { UserProfile } from './UserProfile.jsx'

const rowClass = 'flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl px-2 text-sm text-[var(--sidebar-ink)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]'
const iconClass = 'inline-flex h-10 w-11 cursor-pointer items-center justify-center rounded-xl text-[var(--sidebar-muted)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] hover:text-[var(--sidebar-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)]'

function SettingsButton({ collapsed }) {
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState(null)
  const rootRef = useRef(null)
  const dialogRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    function onPointerDown(event) {
      if (rootRef.current?.contains(event.target) || dialogRef.current?.contains(event.target)) return
      setOpen(false)
    }
    function onKeyDown(event) {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function toggle(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    setAnchor({
      left: collapsed ? rect.right + 8 : rect.left,
      bottom: window.innerHeight - rect.top + 8,
    })
    setOpen((value) => !value)
  }

  const button = (
    <button type="button" aria-label="Settings" aria-expanded={open} onClick={toggle} className={collapsed ? iconClass : rowClass}>
      <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>Settings</span>}
    </button>
  )

  return (
    <div ref={rootRef} className={collapsed ? 'flex justify-center' : ''}>
      {collapsed ? <SidebarTooltip label="Settings">{button}</SidebarTooltip> : button}
      {open && anchor ? createPortal(
        <div
          ref={dialogRef}
          role="dialog"
          aria-label="Settings"
          style={{ left: anchor.left, bottom: anchor.bottom }}
          className="menu-pop panel-shadow fixed z-50 w-56 rounded-xl border border-line bg-surface p-3"
        >
          <p className="text-sm font-medium">Settings</p>
          <p className="mt-2 flex items-center justify-between text-sm text-muted">
            <span>Search chats</span>
            <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[10px]">{searchShortcutLabel()}</kbd>
          </p>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}

export function SidebarFooter({ collapsed, isDark, onToggleTheme }) {
  const themeLabel = isDark ? 'Light mode' : 'Dark mode'
  const ThemeIcon = isDark ? Sun : Moon

  const themeButton = (
    <button type="button" onClick={onToggleTheme} aria-label={themeLabel} className={collapsed ? iconClass : rowClass}>
      <ThemeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {collapsed ? null : <span>{themeLabel}</span>}
    </button>
  )

  return (
    <div className="shrink-0 border-t border-[var(--sidebar-line)] p-2">
      {collapsed ? (
        <div className="flex flex-col items-center gap-1">
          <SidebarTooltip label={themeLabel}>{themeButton}</SidebarTooltip>
          <SettingsButton collapsed />
          <UserProfile collapsed />
        </div>
      ) : (
        <div className="space-y-0.5">
          {themeButton}
          <SettingsButton />
          <UserProfile />
        </div>
      )}
    </div>
  )
}
