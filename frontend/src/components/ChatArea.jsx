import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { EmptyState } from './EmptyState.jsx'
import { MessageList } from './MessageList.jsx'

export function ChatArea({ conversation, onSuggest, busy, onEdit, onCopy, onRegenerate, onFeedback }) {
  const messages = conversation?.messages ?? []
  const conversationId = conversation?.id ?? 'none'
  const scrollerRef = useRef(null)
  const stickRef = useRef(true)
  const [jump, setJump] = useState(false)
  const last = messages[messages.length - 1]
  const tail = last ? `${last.id}:${last.content.length}:${last.status ?? ''}` : 'empty'

  useLayoutEffect(() => {
    stickRef.current = true
    setJump(false)
    const element = scrollerRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [conversationId])

  useEffect(() => {
    if (!stickRef.current) return
    const element = scrollerRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [tail])

  function onScroll() {
    const element = scrollerRef.current
    if (!element) return
    const distance = element.scrollHeight - element.scrollTop - element.clientHeight
    stickRef.current = distance < 96
    setJump((current) => {
      const next = distance > 180
      return current === next ? current : next
    })
  }

  if (messages.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EmptyState onSuggest={onSuggest} />
      </div>
    )
  }

  return (
    <div className="relative min-h-0 flex-1">
      <h1 className="sr-only">{conversation.title}</h1>
      <div ref={scrollerRef} onScroll={onScroll} className="chat-scroll h-full overflow-y-auto">
        <MessageList
          messages={messages}
          busy={busy}
          onEdit={onEdit}
          onCopy={onCopy}
          onRegenerate={onRegenerate}
          onFeedback={onFeedback}
        />
      </div>
      {jump ? (
        <button
          type="button"
          onClick={() => {
            const element = scrollerRef.current
            if (!element) return
            stickRef.current = true
            element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' })
          }}
          className="panel-shadow absolute bottom-3 left-1/2 z-10 inline-flex h-9 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          Scroll to bottom
        </button>
      ) : null}
    </div>
  )
}
