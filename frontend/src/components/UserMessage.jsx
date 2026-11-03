import { memo, useState } from 'react'
import { Check, Copy, Pencil, Paperclip } from 'lucide-react'
import { formatBytes } from '../lib/format.js'
import { isImageAttachment } from '../lib/files.js'
import { iconButtonClass } from '../lib/styles.js'
import { MarkdownContent } from './MarkdownContent.jsx'

function UserMessageBase({ message, busy, isLast, onEdit, onCopy }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.content)
  const [copied, setCopied] = useState(false)
  const attachments = message.attachments ?? []
  const imageFiles = attachments.filter((file) => isImageAttachment(file) || file.previewUrl)
  const imageEdit = message.mode === 'image' && imageFiles.length > 0
  const otherFiles = imageEdit
    ? attachments.filter((file) => !imageFiles.includes(file))
    : attachments

  async function copy() {
    const ok = await onCopy(message.content)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <article className="message-in group flex flex-col items-end">
      {imageEdit ? (
        <ul className="mb-2 flex max-w-full flex-wrap justify-end gap-2">
          {imageFiles.map((file, index) => (
            <li key={file.id || file.name}>
              <figure className="overflow-hidden rounded-xl border border-line bg-surface">
                {file.previewUrl ? (
                  <img
                    src={file.previewUrl}
                    alt={index === 0 ? 'Image to edit' : `Reference image ${index + 1}`}
                    className="h-24 w-24 object-cover"
                  />
                ) : (
                  <span className="flex h-24 w-24 items-center justify-center">
                    <Paperclip className="h-4 w-4 text-muted" aria-hidden="true" />
                  </span>
                )}
                <figcaption className="px-1 py-0.5 text-center text-[10px] font-medium tracking-wide text-muted uppercase">
                  {index === 0 ? 'Source' : 'Ref'}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : null}

      {otherFiles.length > 0 ? (
        <ul className="mb-2 flex max-w-full flex-wrap justify-end gap-1.5">
          {otherFiles.map((file) => (
            <li key={file.id || file.name} className="flex max-w-full items-center gap-2 rounded-xl border border-line bg-surface px-2 py-1.5 text-xs">
              {file.previewUrl ? (
                <img src={file.previewUrl} alt="" className="h-8 w-8 rounded-md object-cover" />
              ) : (
                <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              )}
              <span className="max-w-40 truncate">{file.name}</span>
              <span className="text-muted">{formatBytes(file.size)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {message.mode === 'image' || message.mode === 'video' ? (
        <p className="mb-1 text-[11px] font-medium tracking-wide text-muted uppercase">
          {message.mode === 'video' ? 'Video' : imageEdit ? 'Edit' : 'Image'}
        </p>
      ) : null}

      {editing ? (
        <form
          className="w-full max-w-[min(100%,34rem)]"
          onSubmit={(event) => {
            event.preventDefault()
            if (!draft.trim()) return
            onEdit(message.id, draft)
            setEditing(false)
          }}
        >
          <label className="sr-only" htmlFor={`edit-${message.id}`}>Edit message</label>
          <textarea
            id={`edit-${message.id}`}
            value={draft}
            autoFocus
            rows={3}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                if (!draft.trim()) return
                onEdit(message.id, draft)
                setEditing(false)
              }
              if (event.key === 'Escape') {
                event.stopPropagation()
                setDraft(message.content)
                setEditing(false)
              }
            }}
            className="w-full resize-none rounded-xl border border-line bg-surface px-4 py-2.5 text-[15px] leading-6 outline-none focus:border-accent focus:shadow-[0_0_0_4px_rgba(17,17,17,0.1)]"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDraft(message.content)
                setEditing(false)
              }}
              className="h-9 cursor-pointer rounded-xl px-3 text-sm hover:bg-hover"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!draft.trim()}
              className="h-9 cursor-pointer rounded-xl bg-accent px-3 text-sm font-medium text-accent-ink disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </form>
      ) : (
        message.content ? (
          <div className="max-w-[min(100%,34rem)] rounded-2xl rounded-br-md bg-user px-4 py-2.5 text-[15px] leading-6">
            <MarkdownContent content={message.content} breaks />
          </div>
        ) : null
      )}

      {editing ? null : (
        <div className="message-actions mt-1 flex items-center" data-visible={isLast ? 'true' : 'false'}>
          <button
            type="button"
            aria-label="Edit message"
            disabled={busy}
            onClick={() => {
              setDraft(message.content)
              setEditing(true)
            }}
            className={iconButtonClass}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          {message.content ? (
            <button type="button" aria-label="Copy message" onClick={copy} className={iconButtonClass}>
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            </button>
          ) : null}
        </div>
      )}
    </article>
  )
}

export const UserMessage = memo(UserMessageBase)
