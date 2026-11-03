import { memo, useRef, useState } from 'react'
import { Check, Copy, MoreHorizontal, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react'
import { findModel } from '../data/models.js'
import { balanceMarkdown } from '../lib/markdown.js'
import { iconButtonClass } from '../lib/styles.js'
import { MarkdownContent } from './MarkdownContent.jsx'
import { MediaCard } from './MediaCard.jsx'
import { Menu, MenuItem, placeMenu } from './Menu.jsx'
import { TypingIndicator } from './TypingIndicator.jsx'

function ModelAvatar({ model }) {
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-[11px] font-semibold text-accent-ink" aria-hidden="true">
      {model.mark}
    </span>
  )
}

function AssistantMessageBase({ message, busy, isLast, onCopy, onRegenerate, onFeedback, onEditImage }) {
  const model = findModel(message.modelId)
  const streaming = message.status === 'streaming'
  const [copied, setCopied] = useState(false)
  const [menu, setMenu] = useState(null)
  const triggerRef = useRef(null)

  async function copy() {
    const ok = await onCopy(message.content)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  function openMenu(event) {
    triggerRef.current = event.currentTarget
    if (menu) {
      setMenu(null)
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    setMenu(placeMenu(rect, 1))
  }

  return (
    <article className="message-in group flex gap-3" aria-busy={streaming}>
      <ModelAvatar model={model} />
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-xs font-medium text-muted">{model.name}</p>
        {streaming && !message.content ? <TypingIndicator task={message.task} /> : null}
        {message.content ? (
          <div className="text-[15px] leading-7">
            <MarkdownContent content={balanceMarkdown(message.content)} />
            {streaming ? <span className="stream-cursor" aria-hidden="true" /> : null}
          </div>
        ) : null}
        {!streaming && message.media ? (
          <MediaCard media={message.media} onEditImage={onEditImage} />
        ) : null}
        {streaming ? null : (
          <div
            className="message-actions mt-1 flex items-center"
            data-visible={isLast || menu ? 'true' : 'false'}
            role="group"
            aria-label="Response actions"
          >
            <button type="button" aria-label="Copy response" onClick={copy} className={iconButtonClass}>
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              aria-label="Regenerate response"
              disabled={busy}
              onClick={() => onRegenerate(message.id)}
              className={iconButtonClass}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Like response"
              aria-pressed={message.feedback === 'like'}
              onClick={() => onFeedback(message.id, 'like')}
              className={`${iconButtonClass} ${message.feedback === 'like' ? 'bg-hover text-ink' : ''}`}
            >
              <ThumbsUp className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Dislike response"
              aria-pressed={message.feedback === 'dislike'}
              onClick={() => onFeedback(message.id, 'dislike')}
              className={`${iconButtonClass} ${message.feedback === 'dislike' ? 'bg-hover text-ink' : ''}`}
            >
              <ThumbsDown className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              ref={triggerRef}
              type="button"
              aria-label="More response actions"
              aria-haspopup="menu"
              aria-expanded={Boolean(menu)}
              onClick={openMenu}
              className={iconButtonClass}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <Menu
        open={Boolean(menu)}
        onClose={() => setMenu(null)}
        x={menu?.left ?? 0}
        y={menu?.top ?? 0}
        triggerRef={triggerRef}
        label="More response actions"
      >
        <MenuItem icon={Copy} onClick={() => { copy(); setMenu(null) }}>Copy Markdown</MenuItem>
      </Menu>
    </article>
  )
}

export const AssistantMessage = memo(AssistantMessageBase)
