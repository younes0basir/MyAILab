import { Clapperboard, Image, MessageSquare } from 'lucide-react'

export const CREATION_MODES = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'image', label: 'Image', icon: Image },
  { id: 'video', label: 'Video', icon: Clapperboard },
]

export function CreationMode({ mode, onChange }) {
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Creation mode">
      {CREATION_MODES.map((item) => {
        const selected = item.id === mode
        const Icon = item.icon
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(item.id)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${selected ? 'bg-accent text-accent-ink' : 'text-muted hover:bg-hover hover:text-ink'}`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
