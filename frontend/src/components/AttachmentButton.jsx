import { useRef } from 'react'
import { Plus } from 'lucide-react'
import { iconButtonClass } from '../lib/styles.js'

export function AttachmentButton({ onFiles, disabled }) {
  const inputRef = useRef(null)

  return (
    <>
      <button
        type="button"
        aria-label="Add files"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={`${iconButtonClass} h-10 w-10`}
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
        accept="image/*,.pdf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.css,.html,.sql"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          if (files.length > 0) onFiles(files)
          event.target.value = ''
        }}
      />
    </>
  )
}
