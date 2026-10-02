import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
export function Menu({ open, onClose, x, y, triggerRef, label, children, panelClassName = 'w-44' }) {
  const ref = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined

    function onPointerDown(event) {
      const target = event.target
      if (ref.current?.contains(target)) return
      if (triggerRef?.current?.contains(target)) return
      onCloseRef.current()
    }

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      const list = [...(ref.current?.querySelectorAll('[role="menuitem"]') ?? [])]
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || list.length === 0) return
      event.preventDefault()
      event.stopPropagation()
      const current = list.indexOf(document.activeElement)
      let next = 0
      if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % list.length
      if (event.key === 'ArrowUp') next = current <= 0 ? list.length - 1 : current - 1
      if (event.key === 'End') next = list.length - 1
      list[next]?.focus()
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    ref.current?.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, triggerRef])

  if (!open) return null

  return createPortal(
    <div
      ref={ref}
      role="menu"
      tabIndex={-1}
      aria-label={label}
      style={{ top: y, left: x }}
      className={`menu-pop panel-shadow fixed z-50 rounded-xl border border-line bg-surface p-1 outline-none ${panelClassName}`}
    >
      {children}
    </div>,
    document.body,
  )
}

export function MenuItem({ icon: Icon, children, onClick, tone = 'default' }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-150 hover:bg-hover ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}
    >
      {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
      {children}
    </button>
  )
}

export function placeMenu(rect, itemCount = 3, panelWidth = 176) {
  const height = itemCount * 40 + 12
  const width = panelWidth
  const top = rect.bottom + 6 + height > window.innerHeight ? Math.max(8, rect.top - height - 6) : rect.bottom + 6
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))
  return { top, left }
}
