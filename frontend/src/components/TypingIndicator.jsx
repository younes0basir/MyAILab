const LABEL = {
  image: 'Creating image',
  video: 'Creating video',
}

export function TypingIndicator({ task = 'chat' }) {
  return (
    <div role="status">
      <div className="flex items-center gap-2 text-sm text-muted">
        <span>{LABEL[task] || 'Thinking'}</span>
        <span className="flex items-center gap-1" aria-hidden="true">
          <span className="think-dot" />
          <span className="think-dot" />
          <span className="think-dot" />
        </span>
      </div>
      {task === 'video' ? (
        <p className="mt-1 text-xs text-muted">Agnes usually takes a minute or two.</p>
      ) : null}
    </div>
  )
}
