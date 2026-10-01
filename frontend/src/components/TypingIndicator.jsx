const LABEL = {
  image: 'Creating image',
  video: 'Creating video',
}

export function TypingIndicator({ task = 'chat' }) {
  return (
    <div className="flex items-center gap-2 text-sm text-muted" role="status">
      <span>{LABEL[task] || 'Thinking'}</span>
      <span className="flex items-center gap-1" aria-hidden="true">
        <span className="think-dot" />
        <span className="think-dot" />
        <span className="think-dot" />
      </span>
    </div>
  )
}
