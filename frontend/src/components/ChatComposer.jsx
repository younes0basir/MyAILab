import { useEffect, useRef, useState } from 'react'
import { Paperclip, Square, X } from 'lucide-react'
import { useSpeechInput } from '../hooks/useSpeechInput.js'
import { readAttachment } from '../lib/files.js'
import { AttachmentButton } from './AttachmentButton.jsx'
import { CreationMode } from './CreationMode.jsx'
import { MessageInput } from './MessageInput.jsx'
import { SendButton } from './SendButton.jsx'
import { VoiceButton } from './VoiceButton.jsx'

const MAX_FILES = 8
const MAX_BYTES = 10 * 1024 * 1024

const PLACEHOLDER = {
  chat: 'Message AI...',
  image: 'Describe the image...',
  video: 'Describe the video...',
}

export function ChatComposer({ generating, mode = 'chat', onModeChange, onSend, onStop, onNotify, prefill, focusToken }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)
  const filesRef = useRef(files)
  filesRef.current = files

  const speech = useSpeechInput({
    onText: setText,
    onUnsupported: () => onNotify('Voice input is not supported in this browser'),
    onError: () => onNotify('Microphone access was blocked'),
  })

  useEffect(() => {
    if (!prefill) return
    setText(prefill.text)
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [prefill])

  useEffect(() => {
    if (!focusToken) return
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [focusToken])

  useEffect(() => () => {
    filesRef.current.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
    })
  }, [])

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    if (finePointer) inputRef.current?.focus()
  }, [])

  function addFiles(list) {
    const room = MAX_FILES - files.length
    if (room <= 0) {
      onNotify('You can attach up to 8 files')
      return
    }
    const accepted = []
    for (const file of list) {
      if (accepted.length >= room) {
        onNotify('You can attach up to 8 files')
        break
      }
      if (file.size > MAX_BYTES) {
        onNotify(`${file.name} is larger than 10 MB`)
        continue
      }
      accepted.push({
        key: crypto.randomUUID(),
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
      })
    }
    if (accepted.length > 0) setFiles((current) => [...current, ...accepted])
  }

  function removeFile(key) {
    setFiles((current) => {
      const target = current.find((item) => item.key === key)
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl)
      return current.filter((item) => item.key !== key)
    })
  }

  async function submit(event) {
    event?.preventDefault()
    const value = text.trim()
    if (generating) return
    if (!value && files.length === 0) return
    const attachments = await Promise.all(files.map((entry) => readAttachment(entry)))
    onSend(value, attachments)
    setText('')
    setFiles([])
    speech.stop()
  }

  return (
    <div className="shrink-0">
      {generating ? (
        <div className="mb-2 flex justify-center">
          <button
            type="button"
            onClick={onStop}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            Stop generating
          </button>
        </div>
      ) : null}
      <form
        onSubmit={submit}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return
          setDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          addFiles(Array.from(event.dataTransfer.files ?? []))
        }}
        className="mx-auto w-full max-w-[760px] px-3 sm:px-4"
      >
        <div className={`rounded-[28px] border bg-surface panel-shadow ${dragging ? 'border-ink' : 'border-line'}`}>
          {files.length > 0 ? (
            <ul className="flex flex-wrap gap-2 px-3 pt-3">
              {files.map((item) => (
                <li key={item.key} className="flex max-w-full items-center gap-2 rounded-xl border border-line bg-canvas px-2 py-1.5 text-xs">
                  {item.previewUrl ? (
                    <img src={item.previewUrl} alt="" className="h-8 w-8 rounded-md object-cover" />
                  ) : (
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                  )}
                  <span className="max-w-36 truncate">{item.file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.file.name}`}
                    onClick={() => removeFile(item.key)}
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="px-3 pt-2.5">
            <CreationMode mode={mode} onChange={onModeChange} />
          </div>
          <div className="px-4 pt-2">
            <MessageInput
              value={text}
              onChange={setText}
              onSubmit={() => submit()}
              generating={generating}
              inputRef={inputRef}
              placeholder={PLACEHOLDER[mode] || PLACEHOLDER.chat}
            />
          </div>
          <div className="flex items-center justify-between px-2 pb-2">
            <AttachmentButton onFiles={addFiles} />
            <div className="flex items-center gap-1">
              {speech.listening ? <span className="pr-1 text-xs text-muted">Listening…</span> : null}
              <VoiceButton listening={speech.listening} onClick={() => speech.toggle(text)} />
              <SendButton
                disabled={!text.trim() && files.length === 0}
                generating={generating}
                onStop={onStop}
              />
            </div>
          </div>
        </div>
        <p className="px-2 py-2 text-center text-[11px] leading-4 text-muted">
          <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line · </span>
          Chat, images, and video. Check the results that matter.
        </p>
      </form>
    </div>
  )
}
