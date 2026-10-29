import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { displayInitial, displayName } from '../auth/displayName.js'
import { useAuth } from '../auth/AuthContext.jsx'
import { useDismiss } from '../hooks/useDismiss.js'
import { SidebarTooltip } from './SidebarTooltip.jsx'

export function UserProfile({ collapsed }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const name = displayName(user) || 'Profil'
  const [open, setOpen] = useState(false)
  const [anchor, setAnchor] = useState(null)
  const { ref: rootRef, portalRef: dialogRef } = useDismiss(open, () => setOpen(false))

  async function signOut() {
    setOpen(false)
    await logout()
    navigate('/')
  }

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
      aria-label={`Profil, ${name}`}
      aria-expanded={open}
      onClick={toggle}
      className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl text-sm text-[var(--sidebar-ink)] transition-colors duration-150 hover:bg-[var(--sidebar-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sidebar-ink)] ${collapsed ? 'w-11 justify-center' : 'w-full px-2'}`}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--sidebar-active)] text-xs font-semibold" aria-hidden="true">{displayInitial(user)}</span>
      {collapsed ? null : <span className="truncate">{name}</span>}
    </button>
  )

  return (
    <div ref={rootRef} className={collapsed ? 'flex justify-center' : ''}>
      {collapsed ? <SidebarTooltip label={name}>{button}</SidebarTooltip> : button}
      {open && anchor ? createPortal(
        <div
          ref={dialogRef}
          role="dialog"
          aria-label="Profile"
          style={{ left: anchor.left, bottom: anchor.bottom }}
          className="menu-pop panel-shadow fixed z-50 w-48 rounded-xl border border-line bg-surface p-3"
        >
          <p className="truncate text-sm font-medium">{name}</p>
          {user?.username?.trim() ? (
            <p className="mt-0.5 truncate text-xs text-muted">@{user.username.trim()}</p>
          ) : null}
          <p className="mt-0.5 truncate text-xs text-muted">{user?.email || 'MyAILab'}</p>
          <Link
            to="/app/settings"
            onClick={() => setOpen(false)}
            className="mt-3 block w-full rounded-lg px-2 py-1.5 text-left text-sm text-[var(--ink)] hover:bg-[var(--hover)]"
          >
            Account settings
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="mt-1 w-full cursor-pointer rounded-lg px-2 py-1.5 text-left text-sm text-[var(--ink)] hover:bg-[var(--hover)]"
          >
            Se déconnecter
          </button>
        </div>,
        document.body,
      ) : null}
    </div>
  )
}
