const SUGGESTIONS = [
  { emoji: '💬', label: 'Start a conversation', prompt: 'Help me shape an idea', mode: 'chat' },
  { emoji: '🖼️', label: 'Create an image', prompt: 'A cinematic portrait in warm window light', mode: 'image' },
  { emoji: '🎬', label: 'Make a video', prompt: 'An 8 second clip of waves at dusk', mode: 'video' },
  { emoji: '✨', label: 'Plan a shot', prompt: 'Plan the opening shot of a short film', mode: 'chat' },
]

export function EmptyState({ onSuggest }) {
  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-xl">
        <h1 className="text-center font-serif text-[2rem] leading-tight font-medium tracking-tight text-balance sm:text-5xl">
          What should we create?
        </h1>
        <p className="mx-auto mt-3 max-w-md text-center text-sm leading-6 text-muted">
          Talk through an idea, generate an image, or make a short video.
        </p>
        <ul className="mt-8 grid gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => onSuggest(item.prompt, item.mode)}
                className="flex h-full w-full cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left text-sm transition duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                <span aria-hidden="true" className="text-base">{item.emoji}</span>
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
