import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Paperclip, Square, X } from 'lucide-react'
import { useSpeechInput } from '../hooks/useSpeechInput.js'
import { EDIT_IMAGE_MODEL_ID, findImageModel } from '../data/imageModels.js'
import { fileFromImageUrl, isAudioAttachment, isImageAttachment, readAttachment } from '../lib/files.js'
import { AttachmentButton } from './AttachmentButton.jsx'
import { CreationMode } from './CreationMode.jsx'
import { ImageModelPicker } from './ImageModelPicker.jsx'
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

const HERO_PLACEHOLDER = {
  chat: 'Demander à MyAILab',
  image: 'Décrire une image',
  video: 'Décrire une vidéo',
}

const EDIT_PLACEHOLDER = 'Describe an image, or attach up to 8 to edit'
const HERO_EDIT_PLACEHOLDER = 'Décrire une image, ou joindre jusqu’à 8 pour modifier'
const CHANGE_PLACEHOLDER = 'Describe the change'
const HERO_CHANGE_PLACEHOLDER = 'Décrire la modification'
const PERCEPTION_PLACEHOLDER = 'Ask about this image or speech'
const HERO_PERCEPTION_PLACEHOLDER = 'Demander ce qu’il y a dans l’image ou la parole'
const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
const PERCEPTION_BYTES = 4 * 1024 * 1024

export const ChatComposer = memo(function ChatComposer({
  hero = false,
  generating,
  mode = 'chat',
  imageModelId,
  onImageModelChange,
  onModeChange,
  onSend,
  onStop,
  onNotify,
  prefill,
  focusToken,
  editRequest,
  onEditRequestHandled,
}) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState([])
  const [dragging, setDragging] = useState(false)
  const [inputHeight, setInputHeight] = useState(24)
  const handleHeight = useCallback((next) => {
    setInputHeight((current) => (current === next ? current : next))
  }, [])
  const inputRef = useRef(null)
  const filesRef = useRef(files)
  filesRef.current = files

  const speech = useSpeechInput({
    onText: setText,
    onUnsupported: () => onNotify('Voice input is not supported in this browser'),
    onError: (message) => onNotify(message || 'Voice input failed'),
  })
  const voiceActive = speech.listening || speech.recording
  const voiceLabel = speech.transcribing ? 'Transcribing…' : speech.recording ? 'Recording…' : 'Listening…'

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

  useEffect(() => {
    if (!editRequest?.url) return undefined
    let cancelled = false
    ;(async () => {
      try {
        const file = await fileFromImageUrl(editRequest.url, editRequest.name)
        if (cancelled) return
        setFiles((current) => {
          current.forEach((item) => {
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
          })
          return [{
            key: crypto.randomUUID(),
            file,
            previewUrl: URL.createObjectURL(file),
          }]
        })
        requestAnimationFrame(() => inputRef.current?.focus())
      } catch {
        if (!cancelled) onNotify('Could not load that image for editing')
      } finally {
        if (!cancelled) onEditRequestHandled?.()
      }
    })()
    return () => {
      cancelled = true
    }
  }, [editRequest, onEditRequestHandled, onNotify])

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
      if (mode === 'chat' && (isImageAttachment(file) || isAudioAttachment(file)) && file.size > PERCEPTION_BYTES) {
        onNotify(`${file.name} must be 4 MB or smaller`)
        continue
      }
      accepted.push({
        key: crypto.randomUUID(),
        file,
        previewUrl: isImageAttachment(file) ? URL.createObjectURL(file) : '',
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

  const imageModel = findImageModel(imageModelId)
  const imageFiles = files.filter((item) => isImageAttachment(item.file))
  const editInImageMode = mode === 'image' && imageModel.supportsEdit
  const editReady = editInImageMode && imageFiles.length > 0
  const perceptionReady = mode === 'chat' && files.some((item) => isImageAttachment(item.file) || isAudioAttachment(item.file))
  const needsEditModel = mode === 'image' && !imageModel.supportsEdit && imageFiles.length > 0
  const placeholders = hero ? HERO_PLACEHOLDER : PLACEHOLDER
  const tall = !hero || files.length > 0 || inputHeight > 32
  const showSend = generating || Boolean(text.trim()) || files.length > 0
  const placeholder = editReady
    ? (hero ? HERO_CHANGE_PLACEHOLDER : CHANGE_PLACEHOLDER)
    : editInImageMode
      ? (hero ? HERO_EDIT_PLACEHOLDER : EDIT_PLACEHOLDER)
      : perceptionReady
        ? (hero ? HERO_PERCEPTION_PLACEHOLDER : PERCEPTION_PLACEHOLDER)
        : (placeholders[mode] || placeholders.chat)
  const attachmentLabel = mode === 'image' ? 'Attach images to edit' : 'Add files'
  const attachmentAccept = mode === 'image' ? IMAGE_ACCEPT : undefined
  const editHint = hero
    ? `Modification avec ${imageModel.name}. La première image est la source.`
    : `Editing with ${imageModel.name}. The first image is the source.`
  const perceptionHint = hero
    ? 'Nemotron Omni décrit l’image et transcrit la parole (WAV, MP3 ou FLAC).'
    : 'Nemotron Omni describes the image and transcribes speech (WAV, MP3, or FLAC).'

  return (
    <div className={hero ? '' : 'shrink-0 pb-3'}>
      {generating && !hero ? (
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
        className={hero ? 'w-full' : 'mx-auto w-full max-w-[760px] px-3 sm:px-4'}
      >
        {hero ? (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
            <CreationMode mode={mode} onChange={onModeChange} />
            {mode === 'image' ? (
              <ImageModelPicker
                modelId={imageModelId}
                onChange={onImageModelChange}
                disabled={generating}
              />
            ) : null}
          </div>
        ) : null}
        <div className={`composer-field ${tall ? 'is-tall' : ''} ${dragging ? 'is-drag' : ''}`}>
          {files.length > 0 ? (
            <div className="px-3 pt-3">
              {editReady ? (
                <p className="mb-2 text-xs leading-5 text-muted">{editHint}</p>
              ) : null}
              {perceptionReady ? (
                <p className="mb-2 text-xs leading-5 text-muted">{perceptionHint}</p>
              ) : null}
              {needsEditModel ? (
                <p className="mb-2 flex flex-wrap items-center gap-2 text-xs leading-5 text-muted">
                  <span>{imageModel.name} creates a new image and will not change this photo.</span>
                  <button
                    type="button"
                    onClick={() => onImageModelChange(EDIT_IMAGE_MODEL_ID)}
                    className="inline-flex h-9 cursor-pointer items-center rounded-full border border-line bg-canvas px-3 text-xs font-medium text-ink transition-colors duration-150 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    Edit with FLUX.2 Klein
                  </button>
                </p>
              ) : null}
              <ul className="flex flex-wrap gap-2">
                {files.map((item) => {
                  const imageIndex = imageFiles.findIndex((image) => image.key === item.key)
                  const source = editReady && imageIndex === 0
                  const reference = editReady && imageIndex > 0
                  return (
                    <li key={item.key} className="relative">
                      {item.previewUrl ? (
                        <figure className="overflow-hidden rounded-xl border border-line bg-canvas">
                          <img
                            src={item.previewUrl}
                            alt={source ? 'Image to edit' : reference ? `Reference image ${imageIndex + 1}` : ''}
                            className="h-16 w-16 object-cover"
                          />
                          {editReady ? (
                            <figcaption className="px-1 py-0.5 text-center text-[10px] font-medium tracking-wide text-muted uppercase">
                              {source ? 'Source' : 'Ref'}
                            </figcaption>
                          ) : null}
                        </figure>
                      ) : (
                        <span className="flex max-w-full items-center gap-2 rounded-xl border border-line bg-canvas px-2 py-1.5 text-xs">
                          <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
                          <span className="max-w-36 truncate">{item.file.name}</span>
                        </span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${item.file.name}`}
                        onClick={() => removeFile(item.key)}
                        className="absolute -top-1.5 -right-1.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}
          {hero ? (
            <div className={`flex gap-0.5 px-1.5 ${tall ? 'items-end py-1.5' : 'h-14 items-center'}`}>
              <AttachmentButton onFiles={addFiles} label={attachmentLabel} accept={attachmentAccept} />
              <div className="min-w-0 flex-1 px-1.5">
                <MessageInput
                  value={text}
                  onChange={setText}
                  onSubmit={() => submit()}
                  onHeight={handleHeight}
                  generating={generating}
                  inputRef={inputRef}
                  placeholder={placeholder}
                />
              </div>
              {voiceActive || speech.transcribing ? <span className="px-1 text-xs text-muted">{voiceLabel}</span> : null}
              <VoiceButton listening={voiceActive} disabled={speech.transcribing} onClick={() => speech.toggle(text)} />
              {showSend ? (
                <span className="composer-send">
                  <SendButton
                    disabled={!text.trim() && files.length === 0}
                    generating={generating}
                    onStop={onStop}
                  />
                </span>
              ) : null}
            </div>
          ) : (
            <>
              <div className="px-4 pt-3">
                <MessageInput
                  value={text}
                  onChange={setText}
                  onSubmit={() => submit()}
                  onHeight={handleHeight}
                  generating={generating}
                  inputRef={inputRef}
                  placeholder={placeholder}
                />
              </div>
              <div className="flex flex-wrap items-end justify-between gap-2 px-1.5 pt-1 pb-1.5">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                  <AttachmentButton onFiles={addFiles} disabled={generating} label={attachmentLabel} accept={attachmentAccept} />
                  <CreationMode mode={mode} onChange={onModeChange} />
                  {mode === 'image' ? (
                    <ImageModelPicker
                      modelId={imageModelId}
                      onChange={onImageModelChange}
                      disabled={generating}
                    />
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {voiceActive || speech.transcribing ? <span className="pr-1 text-xs text-muted">{voiceLabel}</span> : null}
                  <VoiceButton listening={voiceActive} disabled={speech.transcribing} onClick={() => speech.toggle(text)} />
                  {showSend ? (
                    <span className="composer-send">
                      <SendButton
                        disabled={!text.trim() && files.length === 0}
                        generating={generating}
                        onStop={onStop}
                      />
                    </span>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </div>
        {hero ? null : (
          <p className="px-2 py-2 text-center text-[11px] leading-4 text-muted">
            <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line · </span>
            Chat, images, and video. Check the results that matter.
          </p>
        )}
      </form>
    </div>
  )
})
