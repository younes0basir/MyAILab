import { useRef } from 'react'
import { Plus } from 'lucide-react'

const DEFAULT_ACCEPT = 'image/*,.pdf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.css,.html,.sql'

export function AttachmentButton({ onFiles, disabled, label = 'Add files', accept = DEFAULT_ACCEPT }) {
  const inputRef = useRef(null)

  return (
    <>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-40"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        accept={accept}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          if (files.length > 0) onFiles(files)
          event.target.value = ''
        }}
      />
    </>
  )
}
