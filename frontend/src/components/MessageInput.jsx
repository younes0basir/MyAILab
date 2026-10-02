import { useLayoutEffect } from 'react'

export function MessageInput({ value, onChange, onSubmit, onHeight, generating, inputRef, placeholder = 'Message AI...' }) {
  useLayoutEffect(() => {
    const element = inputRef.current
    if (!element) return
    element.style.height = '0px'
    const next = Math.min(element.scrollHeight, 180)
    element.style.height = `${next}px`
    onHeight?.(next)
  }, [value, inputRef, onHeight])

  return (
    <label className="block">
      <span className="sr-only">Message</span>
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        placeholder={placeholder}
        disabled={generating}
        enterKeyHint="send"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            if (!generating) onSubmit()
          }
        }}
        className="composer-textarea"
      />
    </label>
  )
}
