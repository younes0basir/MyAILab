import { useCallback, useState } from 'react'
import { Info, Menu, Share } from 'lucide-react'
import { findModel } from '../data/models.js'
import { useDismiss } from '../hooks/useDismiss.js'
import { iconButtonClass } from '../lib/styles.js'
import { ModelSelector } from './ModelSelector.jsx'

export function ChatHeader({
  modelId,
  models,
  onModelChange,
  onToggleSidebar,
  sidebarLabel,
  onShare,
}) {
  const model = findModel(modelId)
  const [infoOpen, setInfoOpen] = useState(false)
  const closeInfo = useCallback(() => setInfoOpen(false), [])
  const infoRef = useDismiss(infoOpen, closeInfo)

  return (
    <header className="flex h-14 shrink-0 items-center gap-1 px-2 sm:px-3">
      <button
        type="button"
        aria-label={sidebarLabel}
        aria-controls="sidebar"
        onClick={onToggleSidebar}
        className={iconButtonClass}
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>
      <ModelSelector models={models} modelId={modelId} onChange={onModelChange} />
      <div className="ml-auto flex items-center gap-1">
        <div ref={infoRef} className="relative">
          <button
            type="button"
            aria-label="Model information"
            aria-expanded={infoOpen}
            onClick={() => setInfoOpen((open) => !open)}
            className={iconButtonClass}
          >
            <Info className="h-4 w-4" aria-hidden="true" />
          </button>
          {infoOpen ? (
            <div className="panel-shadow absolute top-full right-0 z-30 mt-1 w-72 rounded-xl border border-line bg-surface p-3">
              <p className="text-sm font-medium">{model.name}</p>
              <p className="mt-0.5 text-xs text-muted">{model.provider}</p>
              <p className="mt-2 text-sm leading-6">{model.blurb}</p>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onShare}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm text-muted transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Share className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Share</span>
        </button>
      </div>
    </header>
  )
}
