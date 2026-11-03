import { useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { findImageModel, IMAGE_MODELS } from '../data/imageModels.js'
import { composerChipClass } from '../lib/styles.js'
import { Menu, MenuItem, placeMenu } from './Menu.jsx'

const PANEL_WIDTH = 248

export function ImageModelPicker({ modelId, onChange, disabled = false }) {
  const selected = findImageModel(modelId)
  const triggerRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState({ top: 0, left: 0 })

  function toggleMenu() {
    if (disabled) return
    if (open) {
      setOpen(false)
      return
    }
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) return
    setCoords(placeMenu(rect, IMAGE_MODELS.length, PANEL_WIDTH))
    setOpen(true)
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Image model: ${selected.name}`}
        onClick={toggleMenu}
        className={`${composerChipClass} cursor-pointer pl-2`}
      >
        <span
          className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent text-[10px] font-semibold text-accent-ink"
          aria-hidden="true"
        >
          {selected.mark}
        </span>
        <span className="max-w-[7.5rem] truncate sm:max-w-[9rem]">{selected.name}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        x={coords.left}
        y={coords.top}
        triggerRef={triggerRef}
        label="Image models"
        panelClassName="w-[248px]"
      >
        {IMAGE_MODELS.map((model) => {
          const active = model.id === selected.id
          return (
            <MenuItem
              key={model.id}
              onClick={() => {
                onChange(model.id)
                setOpen(false)
              }}
            >
              <span className="flex w-full min-w-0 items-center gap-2">
                <span
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-canvas text-[10px] font-semibold text-ink ring-1 ring-line"
                  aria-hidden="true"
                >
                  {model.mark}
                </span>
                <span className="min-w-0 flex-1 truncate">{model.name}</span>
                {model.supportsEdit ? (
                  <span className="shrink-0 rounded-full bg-canvas px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-muted uppercase ring-1 ring-line">
                    Edit
                  </span>
                ) : null}
                {active ? <Check className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" /> : null}
              </span>
            </MenuItem>
          )
        })}
      </Menu>
    </>
  )
}
