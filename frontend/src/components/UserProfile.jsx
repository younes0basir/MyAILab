import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SidebarTooltip } from './SidebarTooltip.jsx'

export function UserProfile({ collapsed }) {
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
    <button
      type="button"
      aria-label="Profile, Adnane"
      aria-expanded={open}
      onClick={toggle}
      className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl text-sm text-[var(--sidebar-ink)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)] ${collapsed ? 'w-11 justify-center' : 'w-full px-2'}`}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sidebar-active)] text-xs font-semibold" aria-hidden="true">A</span>
      {collapsed ? null : <span className="truncate">Adnane</span>}
    </button>
  )

  return (
    <div ref={rootRef} className={collapsed ? 'flex justify-center' : ''}>
      {collapsed ? <SidebarTooltip label="Adnane">{button}</SidebarTooltip> : button}
      {open && anchor ? createPortal(
        <div
          ref={dialogRef}
          role="dialog"
          aria-label="Profile"
          style={{ left: anchor.left, bottom: anchor.bottom }}
          className="menu-pop panel-shadow fixed z-50 w-48 rounded-xl border border-line bg-surface p-3"
        >
          <p className="text-sm font-medium">Adnane</p>
          <p className="mt-0.5 text-xs text-muted">MyAILab</p>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
