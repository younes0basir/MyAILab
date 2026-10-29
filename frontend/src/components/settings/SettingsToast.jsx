import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'

/**
 * @param {{ message: string, onDone?: () => void }} props
 */
export function SettingsToast({ message, onDone }) {
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    const exitTimer = setTimeout(() => setExiting(true), 3600)
    const doneTimer = setTimeout(() => onDone?.(), 3900)
    return () => {
      clearTimeout(exitTimer)
      clearTimeout(doneTimer)
    }
  }, [message, onDone])

  return (
    <div
      role="status"
      className={`pointer-events-none fixed top-[4.75rem] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-line bg-surface/95 px-4 py-2.5 text-sm font-medium text-ink shadow-[0_16px_40px_color-mix(in_srgb,var(--ink)_16%,transparent)] backdrop-blur-md ${
        exiting ? 'settings-toast--exit' : 'settings-toast'
      }`}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-accent-ink">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      {message}
    </div>
  )
}
