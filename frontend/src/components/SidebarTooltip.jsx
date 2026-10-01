import { useState } from 'react'
import { createPortal } from 'react-dom'

export function SidebarTooltip({ label, children }) {
  const [anchor, setAnchor] = useState(null)

  function show(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    setAnchor({ top: rect.top + rect.height / 2, left: rect.right + 8 })
  }

  return (
    <span className="inline-flex" onMouseEnter={show} onMouseLeave={() => setAnchor(null)} onFocus={show} onBlur={() => setAnchor(null)}>
      {children}
      {anchor ? createPortal(
        <span
          role="tooltip"
          style={{ top: anchor.top, left: anchor.left }}
          className="pointer-events-none fixed z-[70] -translate-y-1/2 rounded-md bg-accent px-2 py-1 text-xs whitespace-nowrap text-accent-ink"
        >
          {label}
        </span>,
        document.body,
      ) : null}
    </span>
  )
}
