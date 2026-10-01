import { useLayoutEffect } from 'react'

export function MessageInput({ value, onChange, onSubmit, generating, inputRef, placeholder = 'Message AI...' }) {
  useLayoutEffect(() => {
    const element = inputRef.current
    if (!element) return
    element.style.height = '0px'
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`
  }, [value, inputRef])

  return (
    <label className="block">
      <span className="sr-only">Message</span>
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        placeholder={placeholder}
        enterKeyHint="send"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            if (!generating) onSubmit()
          }
        }}
        className="max-h-[200px] min-h-7 w-full resize-none bg-transparent py-1 text-[15px] leading-6 outline-none placeholder:text-muted"
      />
    </label>
  )
}
