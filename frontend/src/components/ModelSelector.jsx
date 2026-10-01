import { useCallback, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { findModel } from '../data/models.js'
import { useDismiss } from '../hooks/useDismiss.js'

export function ModelSelector({ models, modelId, onChange }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const ref = useDismiss(open, close)
  const current = findModel(modelId)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex h-9 max-w-[46vw] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-medium transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:max-w-none"
      >
        <span className="truncate">{current.name}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </button>
      {open ? (
        <ul
          role="listbox"
          aria-label="Models"
          className="panel-shadow absolute top-full left-0 z-30 mt-1 w-64 rounded-xl border border-line bg-surface p-1"
        >
          {models.map((model) => {
            const selected = model.id === current.id
            return (
              <li key={model.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(model.id)
                    setOpen(false)
                  }}
                  className="flex w-full cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-hover"
                >
                  <span className="mt-0.5 w-4 shrink-0">
                    {selected ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{model.name}</span>
                    <span className="block text-xs text-muted">{model.provider}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
