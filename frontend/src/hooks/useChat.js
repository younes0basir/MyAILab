import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_IMAGE_MODEL_ID,
  findImageModel,
  findImageModelByKey,
  IMAGE_MODELS,
} from '../data/imageModels.js'
import { findModel, MODELS, setChatModels } from '../data/models.js'
import { apiFetch } from '../lib/api.js'
import { ApiError } from '../lib/api.js'
import { fetchAccountSettings } from '../lib/accountService.js'
import { imageResultCaption, resolveKind, streamChat, videoResultCaption } from '../lib/chatService.js'
import {
  appendConversationMessage,
  conversationFromApi,
  createConversation,
  deleteConversationApi,
  fetchConversation,
  listConversations,
  patchConversation as patchConversationApi,
  patchConversationMessage,
  truncateConversationMessages,
} from '../lib/conversationService.js'
import { loadUiPrefs, saveUiPrefs } from '../lib/conversationUiStorage.js'
import { isImageAttachment } from '../lib/files.js'
import { generateImage } from '../lib/imageGenerationService.js'
import { preloadPuterImage } from '../lib/puterImage.js'
import { generateVideo } from '../lib/videoGenerationService.js'

const LEGACY_STORAGE_KEY = 'myailab.chat.v2'

const VIDEO_ASPECTS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'])

function cleanMedia(media) {
  if (!media || (media.kind !== 'image' && media.kind !== 'video')) return null
  const aspect = media.kind === 'video'
    ? (VIDEO_ASPECTS.has(media.aspect) ? media.aspect : '16:9')
    : (media.aspect === '16:9' || media.aspect === '9:16' || media.aspect === '4:3' ? media.aspect : '1:1')
  const next = {
    kind: media.kind,
    prompt: typeof media.prompt === 'string' ? media.prompt : '',
    aspect,
    seed: Number(media.seed) || 1,
    duration: Number(media.duration) || 0,
  }
  if (typeof media.url === 'string' && media.url.trim()) {
    next.url = media.url.trim()
  }
  return next
}

function lastUserMessage(messages) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return messages[index]
  }
  return null
}

function lastUserPrompt(messages) {
  const message = lastUserMessage(messages)
  return typeof message?.content === 'string' ? message.content.trim() : ''
}

const MAX_EDIT_IMAGE_CHARS = 8 * 1024 * 1024

function editImagesFromMessage(message, maxImages) {
  const attachments = Array.isArray(message?.attachments) ? message.attachments : []
  const imageFiles = attachments.filter((file) => isImageAttachment(file) || (typeof file?.dataUrl === 'string' && file.dataUrl.trim()))
  const payloads = imageFiles
    .map((file) => (typeof file.dataUrl === 'string' ? file.dataUrl.trim() : ''))
    .filter(Boolean)
  return { imageFiles, payloads: payloads.slice(0, maxImages), truncated: payloads.length > maxImages }
}

function uid() {
  return crypto.randomUUID()
}

function withoutPreview(file) {
  return {
    id: file.id,
    name: file.name,
    size: file.size,
    type: file.type,
    excerpt: file.excerpt || '',
  }
}

function makeTitle(text, attachments) {
  const source = text.trim() || attachments[0]?.name || 'New chat'
  const clean = source.replace(/\s+/g, ' ')
  return clean.length > 42 ? `${clean.slice(0, 42).trim()}…` : clean
}

function modeFromConversation(conversation) {
  const messages = conversation?.messages ?? []
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const mode = messages[index].mode
    if (messages[index].role === 'user' && (mode === 'chat' || mode === 'image' || mode === 'video')) return mode
  }
  return 'chat'
}

function emptyConversation(id) {
  const timestamp = Date.now()
  return {
    id,
    title: 'New chat',
    pinned: false,
    createdAt: timestamp,
    updatedAt: timestamp,
    messages: [],
  }
}

function isDemoConversation(conversation) {
  return typeof conversation?.id === 'string' && conversation.id.startsWith('seed-')
}

function normalize(conversations) {
  return conversations
    .filter((conversation) => conversation && typeof conversation.id === 'string' && !isDemoConversation(conversation) && Array.isArray(conversation.messages))
    .map((conversation) => ({
      id: conversation.id,
      title: typeof conversation.title === 'string' && conversation.title.trim() ? conversation.title : 'New chat',
      pinned: Boolean(conversation.pinned),
      createdAt: Number(conversation.createdAt) || Date.now(),
      updatedAt: Number(conversation.updatedAt) || Date.now(),
      messages: conversation.messages.flatMap((message) => {
        if (!message || (message.role !== 'user' && message.role !== 'assistant')) return []
        const content = typeof message.content === 'string' ? message.content : ''
        if (message.role === 'assistant' && !content) return []
        return [{
          id: typeof message.id === 'string' ? message.id : uid(),
          role: message.role,
          content,
          createdAt: Number(message.createdAt) || Date.now(),
          attachments: Array.isArray(message.attachments)
            ? message.attachments.map((file) => withoutPreview(file))
            : [],
          feedback: message.feedback === 'like' || message.feedback === 'dislike' ? message.feedback : null,
          status: message.role === 'assistant' ? 'complete' : undefined,
          modelId: typeof message.modelId === 'string' ? message.modelId : undefined,
          mode: message.mode === 'image' || message.mode === 'video' ? message.mode : message.mode === 'chat' ? 'chat' : undefined,
          task: message.task === 'image' || message.task === 'video' ? message.task : 'chat',
          media: cleanMedia(message.media),
        }]
      }),
    }))
}

function loadLegacyStored() {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!Array.isArray(data.conversations)) return null
    return {
      conversations: normalize(data.conversations),
      activeId: typeof data.activeId === 'string' ? data.activeId : null,
    }
  } catch {
    return null
  }
}

function messageMetadata(message) {
  const metadata = {}
  if (message.mode === 'chat' || message.mode === 'image' || message.mode === 'video') {
    metadata.mode = message.mode
  }
  if (Array.isArray(message.attachments) && message.attachments.length > 0) {
    metadata.attachments = message.attachments.map((file) => withoutPreview(file))
  }
  if (message.feedback === 'like' || message.feedback === 'dislike') {
    metadata.feedback = message.feedback
  }
  if (message.media) metadata.media = message.media
  if (typeof message.modelId === 'string') metadata.modelId = message.modelId
  if (message.task === 'image' || message.task === 'video') metadata.task = message.task
  if (typeof message.status === 'string') metadata.status = message.status
  return metadata
}

const IMAGE_MODEL_DEFAULT_VERSION = 3
const PREVIOUS_DEFAULT_IMAGE_MODEL_IDS = new Set(['flux-klein-4b', 'flux-3-image-klein'])

function initialImageModelId(ui) {
  const stored = ui?.imageModelId
  const valid = IMAGE_MODELS.some((model) => model.id === stored)
  if ((ui?.imageDefaultVersion ?? 0) >= IMAGE_MODEL_DEFAULT_VERSION) {
    return valid ? stored : DEFAULT_IMAGE_MODEL_ID
  }
  if (valid && !PREVIOUS_DEFAULT_IMAGE_MODEL_IDS.has(stored)) return stored
  return DEFAULT_IMAGE_MODEL_ID
}

function createInitial() {
  const ui = loadUiPrefs()
  return {
    conversations: [],
    activeId: ui?.activeId ?? null,
    modelId: MODELS.some((model) => model.id === ui?.modelId) ? ui.modelId : MODELS[0]?.id,
    imageModelId: initialImageModelId(ui),
    mode: ui?.mode === 'image' || ui?.mode === 'video' ? ui.mode : 'chat',
  }
}

async function importLegacyConversations(conversations) {
  for (const conversation of conversations) {
    if (!conversation.messages.length) continue
    const { conversation: created } = await createConversation({
      title: conversation.title,
    })
    if (conversation.pinned) {
      await patchConversationApi(created.id, { pinned: true })
    }
    for (const message of conversation.messages) {
      const status = message.status === 'streaming' ? 'complete' : message.status
      await appendConversationMessage(created.id, {
        role: message.role,
        content: message.content,
        metadata: messageMetadata({ ...message, status }),
      })
    }
  }
}

function sidebarList(conversations) {
  return conversations.map(({ id, title, pinned, createdAt, updatedAt }) => ({
    id,
    title,
    pinned,
    createdAt,
    updatedAt,
  }))
}

function sameSidebar(current, next) {
  if (current.length !== next.length) return false
  for (let index = 0; index < current.length; index += 1) {
    const item = current[index]
    const other = next[index]
    if (item.id !== other.id || item.title !== other.title || item.pinned !== other.pinned || item.updatedAt !== other.updatedAt) {
      return false
    }
  }
  return true
}

export function useChat() {
  const [state, setState] = useState(createInitial)
  const [phase, setPhase] = useState('idle')
  const [hydrated, setHydrated] = useState(false)
  const stateRef = useRef(state)
  const phaseRef = useRef(phase)
  const runRef = useRef(0)
  const abortRef = useRef(null)
  const variantRef = useRef({})
  const loadedMessagesRef = useRef(new Set())
  const serverConversationIdsRef = useRef(new Set())

  stateRef.current = state
  phaseRef.current = phase

  useEffect(() => {
    saveUiPrefs({
      activeId: state.activeId,
      modelId: state.modelId,
      imageModelId: state.imageModelId,
      imageDefaultVersion: IMAGE_MODEL_DEFAULT_VERSION,
      mode: state.mode,
    })
  }, [state.activeId, state.imageModelId, state.mode, state.modelId])

  const mergeConversationDetail = useCallback((conversationId, detail) => {
    loadedMessagesRef.current.add(conversationId)
    setState((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) => (
        conversation.id === conversationId
          ? conversationFromApi(detail.conversation, detail.messages)
          : conversation
      )),
    }))
  }, [])

  const loadConversationMessages = useCallback(async (conversationId) => {
    if (!conversationId || loadedMessagesRef.current.has(conversationId)) return
    const detail = await fetchConversation(conversationId)
    mergeConversationDetail(conversationId, detail)
  }, [mergeConversationDetail])

  useEffect(() => {
    let cancelled = false

    async function hydrate() {
      try {
        const modelsPayload = await apiFetch('/api/ai/models?type=CHAT')
        if (!cancelled && Array.isArray(modelsPayload.models) && modelsPayload.models.length > 0) {
          setChatModels(modelsPayload.models)
          setState((prev) => {
            const valid = modelsPayload.models.some((model) => model.id === prev.modelId)
            return {
              ...prev,
              modelId: valid ? prev.modelId : modelsPayload.models[0].id,
            }
          })
        }

        let { conversations: rows } = await listConversations()
        if (cancelled) return

        const legacy = loadLegacyStored()
        if (rows.length === 0 && legacy?.conversations?.length) {
          await importLegacyConversations(legacy.conversations)
          localStorage.removeItem(LEGACY_STORAGE_KEY)
          const reload = await listConversations()
          rows = reload.conversations
          if (cancelled) return
        }

        let conversations = rows.map((row) => conversationFromApi(row, []))
        serverConversationIdsRef.current = new Set(conversations.map((item) => item.id))
        let activeId = stateRef.current.activeId
        if (activeId && !conversations.some((item) => item.id === activeId)) {
          activeId = null
        }
        if (!activeId && conversations.length > 0) {
          activeId = conversations[0].id
        }

        if (activeId) {
          const detail = await fetchConversation(activeId)
          if (cancelled) return
          loadedMessagesRef.current.add(activeId)
          conversations = conversations.map((item) => (
            item.id === activeId
              ? conversationFromApi(detail.conversation, detail.messages)
              : item
          ))
        }

        setState((prev) => ({
          ...prev,
          activeId,
          conversations,
        }))
      } catch {
        // Keep empty state; user can still start a new chat when online again.
      } finally {
        if (!cancelled) setHydrated(true)
      }
    }

    hydrate()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => () => {
    runRef.current += 1
    abortRef.current?.abort()
  }, [])

  const patchConversation = useCallback((conversationId, updater) => {
    setState((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) => (
        conversation.id === conversationId ? updater(conversation) : conversation
      )),
    }))
  }, [])

  const cancelInFlight = useCallback(() => {
    runRef.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    setPhase('idle')
    setState((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) => ({
        ...conversation,
        messages: conversation.messages.flatMap((message) => {
          if (message.status !== 'streaming') return [message]
          if (!message.content) return []
          return [{ ...message, status: 'stopped' }]
        }),
      })),
    }))
  }, [])

  const runGeneration = useCallback((conversationId, assistantId, history, modelId, imageModelId, mode) => {
    const runId = ++runRef.current
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('thinking')

    const model = findModel(modelId)
    const imageModel = findImageModel(imageModelId)
    const variant = variantRef.current[assistantId] ?? 0
    let acc = ''
    let timer = 0

    const flush = (status, nextMedia) => {
      patchConversation(conversationId, (conversation) => ({
        ...conversation,
        updatedAt: status === 'streaming' ? conversation.updatedAt : Date.now(),
        messages: conversation.messages.map((message) => (
          message.id === assistantId
            ? {
              ...message,
              content: acc,
              status,
              modelId: model.id,
              media: nextMedia === undefined ? message.media ?? null : nextMedia,
            }
            : message
        )),
      }))
    }

    const finish = async () => {
      let media = null
      let task = resolveKind(mode, lastUserPrompt(history))
      try {
        if (task === 'image') {
          const prompt = lastUserPrompt(history)
          const maxImages = imageModel.maxReferenceImages ?? 8
          const editSource = imageModel.supportsEdit
            ? editImagesFromMessage(lastUserMessage(history), maxImages)
            : null
          if (!prompt) {
            acc = editSource?.imageFiles.length
              ? 'Describe how to edit the attached image.'
              : 'Describe the image you want to create.'
          } else if (editSource?.imageFiles.length && editSource.payloads.length === 0) {
            acc = 'That attached image is no longer available. Attach it again to edit.'
          } else if (editSource?.truncated) {
            acc = `Attach at most ${maxImages} images for this edit.`
          } else if (editSource?.payloads.some((image) => image.length > MAX_EDIT_IMAGE_CHARS)) {
            acc = 'Each attached image must be 6 MB or smaller.'
          } else {
            const seed = variant > 0 ? variant : 0
            const editing = Boolean(editSource?.payloads.length)
            const result = await generateImage({
              prompt,
              modelKey: editing ? (imageModel.editModelKey || imageModel.modelKey) : imageModel.modelKey,
              conversationId,
              seed,
              sourceImageBase64: editing ? editSource.payloads[0] : undefined,
              referenceImagesBase64: editing ? editSource.payloads.slice(1) : undefined,
              signal: controller.signal,
            })
            if (runId !== runRef.current) return
            const named = result.generation?.modelName
            const resultModel = findImageModelByKey(result.generation?.modelKey ?? imageModel.modelKey)
            acc = imageResultCaption(result.image.prompt || prompt, variant, named || resultModel.name)
            media = {
              kind: 'image',
              prompt: result.image.prompt || prompt,
              aspect: result.image.width / result.image.height > 1.2 ? '4:3' : '1:1',
              seed: result.image.seed,
              url: result.image.url,
              duration: 0,
            }
            flush('streaming')
          }
        } else if (task === 'video') {
          const prompt = lastUserPrompt(history)
          if (!prompt) {
            acc = 'Describe the video you want to create.'
          } else {
            const seed = variant > 0 ? variant : 0
            const result = await generateVideo({
              prompt,
              conversationId,
              seed,
              signal: controller.signal,
            })
            if (runId !== runRef.current) return
            const video = result.video
            if (!video?.url) {
              acc = 'Video generation finished without a file.'
            } else {
              acc = videoResultCaption(video.prompt || prompt, variant, video)
              media = {
                kind: 'video',
                prompt: video.prompt || prompt,
                aspect: video.aspectRatio || '16:9',
                seed: video.seed ?? seed,
                url: video.url,
                duration: Number(video.durationSeconds) || Number(video.seconds) || 5,
              }
            }
            flush('streaming')
          }
        } else {
          setPhase('streaming')
          media = await streamChat({
            model,
            messages: history,
            variant,
            mode,
            conversationId,
            signal: controller.signal,
            onDelta(delta) {
              if (runId !== runRef.current) return
              acc += delta
              if (!timer) {
                timer = window.setTimeout(() => {
                  timer = 0
                  if (runId !== runRef.current) return
                  flush('streaming')
                }, 40)
              }
            },
            onStatus(status) {
              if (runId !== runRef.current) return
              if (status !== 'image' && status !== 'video') return
              task = status
              patchConversation(conversationId, (conversation) => ({
                ...conversation,
                messages: conversation.messages.map((message) => (
                  message.id === assistantId ? { ...message, task: status } : message
                )),
              }))
            },
          })
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // User stopped generation.
        } else if (err instanceof ApiError) {
          if (err.status === 401) {
            acc = task === 'video'
              ? 'Sign in to create videos with Agnes.'
              : task === 'image'
                ? 'Sign in to create images.'
                : 'Sign in to use chat.'
          } else {
            acc = err.message || (
              task === 'video'
                ? 'Video generation failed.'
                : task === 'image'
                  ? 'Image generation failed.'
                  : 'Chat failed. Check NVIDIA orchestrator key (Nvidia_API_base).'
            )
          }
        } else if (task === 'video') {
          acc = 'Video generation failed. Try again in a moment.'
        } else if (task === 'image') {
          acc = err instanceof Error && err.message
            ? err.message
            : 'Image generation failed. Try again in a moment.'
        } else if (err instanceof ApiError) {
          acc = err.message || 'Chat failed. Check NVIDIA orchestrator key (Nvidia_API_base).'
        } else {
          acc = 'Chat failed. Try again in a moment.'
        }
      } finally {
        if (timer) window.clearTimeout(timer)
        if (runId === runRef.current) {
          const stopped = controller.signal.aborted
          if (stopped && !acc) {
            patchConversation(conversationId, (conversation) => ({
              ...conversation,
              messages: conversation.messages.filter((message) => message.id !== assistantId),
            }))
          } else {
            if (media?.kind === 'image' || media?.kind === 'video') task = media.kind
            flush(stopped ? 'stopped' : 'complete', stopped ? null : media)
            void patchConversationMessage(conversationId, assistantId, {
              content: acc,
              metadata: messageMetadata({
                role: 'assistant',
                modelId: model.id,
                task,
                mode,
                status: stopped ? 'stopped' : 'complete',
                media: stopped ? null : media,
              }),
            }).catch(() => {})
          }
          setPhase('idle')
          abortRef.current = null
        }
      }
    }

    finish()
  }, [patchConversation])

  const sendMessage = useCallback((text, attachments = []) => {
    const trimmed = text.trim()
    if (phaseRef.current !== 'idle' || !hydrated) return
    if (!trimmed && attachments.length === 0) return

    const current = stateRef.current
    let conversationId = current.activeId
    let conversation = conversationId
      ? current.conversations.find((item) => item.id === conversationId)
      : null

    const mode = current.mode || 'chat'
    const modelId = current.modelId
    const provisionalUserId = uid()
    const provisionalAssistantId = uid()
    const userMessage = {
      id: provisionalUserId,
      role: 'user',
      content: trimmed,
      mode,
      attachments,
      createdAt: Date.now(),
    }
    const assistantMessage = {
      id: provisionalAssistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      status: 'streaming',
      feedback: null,
      modelId,
      task: resolveKind(mode, trimmed),
      media: null,
    }

    if (!conversation) {
      conversationId = uid()
      conversation = emptyConversation(conversationId)
    }

    const history = [...conversation.messages, userMessage]

    setState((prev) => {
      const base = prev.conversations.filter((item) => item.messages.length > 0 || item.id === conversationId)
      const prior = base.find((item) => item.id === conversationId) ?? conversation
      const next = {
        ...prior,
        title: prior.messages.length === 0 ? makeTitle(trimmed, attachments) : prior.title,
        updatedAt: Date.now(),
        messages: [...prior.messages, userMessage, assistantMessage],
      }
      const exists = base.some((item) => item.id === conversationId)
      return {
        ...prev,
        activeId: conversationId,
        conversations: exists
          ? base.map((item) => (item.id === conversationId ? next : item))
          : [next, ...base],
      }
    })

    void (async () => {
      try {
        let serverConversationId = conversationId
        const existing = stateRef.current.conversations.find((item) => item.id === conversationId)
        const firstMessage = (existing?.messages.length ?? 0) === 0

        if (!serverConversationIdsRef.current.has(conversationId)) {
          const { conversation: created } = await createConversation({
            title: makeTitle(trimmed, attachments),
          })
          serverConversationId = created.id
          serverConversationIdsRef.current.add(serverConversationId)
          loadedMessagesRef.current.add(serverConversationId)
          setState((prev) => ({
            ...prev,
            activeId: serverConversationId,
            conversations: prev.conversations.map((item) => {
              if (item.id !== conversationId) return item
              return {
                ...item,
                id: serverConversationId,
                title: created.title || item.title,
              }
            }),
          }))
        } else if (firstMessage) {
          void patchConversationApi(serverConversationId, { title: makeTitle(trimmed, attachments) }).catch(() => {})
        }

        const userPersisted = await appendConversationMessage(serverConversationId, {
          role: 'user',
          content: trimmed,
          metadata: messageMetadata(userMessage),
        })
        const assistantPersisted = await appendConversationMessage(serverConversationId, {
          role: 'assistant',
          content: '',
          metadata: messageMetadata({ ...assistantMessage, status: 'streaming' }),
        })

        setState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((item) => {
            if (item.id !== serverConversationId) return item
            return {
              ...item,
              messages: item.messages.map((message) => {
                if (message.id === provisionalUserId) return { ...message, id: userPersisted.message.id }
                if (message.id === provisionalAssistantId) return { ...message, id: assistantPersisted.message.id }
                return message
              }),
            }
          }),
        }))

        runGeneration(
          serverConversationId,
          assistantPersisted.message.id,
          history,
          modelId,
          current.imageModelId,
          mode,
        )
      } catch {
        setPhase('idle')
        patchConversation(conversationId, (conv) => ({
          ...conv,
          messages: conv.messages.filter(
            (message) => message.id !== provisionalUserId && message.id !== provisionalAssistantId,
          ),
        }))
      }
    })()
  }, [hydrated, patchConversation, runGeneration])

  const regenerate = useCallback((assistantId) => {
    if (phaseRef.current !== 'idle') return
    const current = stateRef.current
    const conversation = current.conversations.find((item) => item.id === current.activeId)
    if (!conversation) return
    const index = conversation.messages.findIndex((message) => message.id === assistantId)
    if (index < 0) return

    variantRef.current[assistantId] = (variantRef.current[assistantId] ?? 0) + 1
    const history = conversation.messages.slice(0, index)
    const source = [...history].reverse().find((message) => message.role === 'user')
    const mode = source?.mode || current.mode || 'chat'

    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((item) => {
        if (item.id !== conversation.id) return item
        return {
          ...item,
          updatedAt: Date.now(),
          messages: item.messages.map((message) => (
            message.id === assistantId
              ? {
                ...message,
                content: '',
                status: 'streaming',
                feedback: null,
                modelId: current.modelId,
                task: resolveKind(mode, source?.content || ''),
                media: null,
              }
              : message
          )),
        }
      }),
    }))

    void (async () => {
      if (!serverConversationIdsRef.current.has(conversation.id)) {
        runGeneration(conversation.id, assistantId, history, current.modelId, current.imageModelId, mode)
        return
      }
      try {
        await truncateConversationMessages(conversation.id, assistantId)
        const assistantPersisted = await appendConversationMessage(conversation.id, {
          role: 'assistant',
          content: '',
          metadata: messageMetadata({
            role: 'assistant',
            modelId: current.modelId,
            task: resolveKind(mode, source?.content || ''),
            mode,
            status: 'streaming',
            media: null,
          }),
        })
        setState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((item) => {
            if (item.id !== conversation.id) return item
            return {
              ...item,
              messages: item.messages.map((message) => (
                message.id === assistantId
                  ? { ...message, id: assistantPersisted.message.id }
                  : message
              )),
            }
          }),
        }))
        runGeneration(
          conversation.id,
          assistantPersisted.message.id,
          history,
          current.modelId,
          current.imageModelId,
          mode,
        )
      } catch {
        runGeneration(conversation.id, assistantId, history, current.modelId, current.imageModelId, mode)
      }
    })()
  }, [runGeneration])

  const editMessage = useCallback((messageId, nextText) => {
    const trimmed = nextText.trim()
    if (!trimmed || phaseRef.current !== 'idle') return
    const current = stateRef.current
    const conversation = current.conversations.find((item) => item.id === current.activeId)
    if (!conversation) return
    const index = conversation.messages.findIndex((message) => message.id === messageId)
    if (index < 0 || conversation.messages[index].role !== 'user') return

    const kept = conversation.messages.slice(0, index)
    const mode = conversation.messages[index].mode || current.mode || 'chat'
    const userMessage = {
      ...conversation.messages[index],
      content: trimmed,
      mode,
      createdAt: Date.now(),
    }
    const assistantMessage = {
      id: uid(),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      status: 'streaming',
      feedback: null,
      modelId: current.modelId,
      task: resolveKind(mode, trimmed),
      media: null,
    }
    const retitle = kept.every((message) => message.role !== 'user')

    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((item) => {
        if (item.id !== conversation.id) return item
        return {
          ...item,
          title: retitle ? makeTitle(trimmed, userMessage.attachments ?? []) : item.title,
          updatedAt: Date.now(),
          messages: [...kept, userMessage, assistantMessage],
        }
      }),
    }))

    void (async () => {
      if (!serverConversationIdsRef.current.has(conversation.id)) {
        runGeneration(
          conversation.id,
          assistantMessage.id,
          [...kept, userMessage],
          current.modelId,
          current.imageModelId,
          mode,
        )
        return
      }
      try {
        await truncateConversationMessages(conversation.id, messageId)
        const userPersisted = await appendConversationMessage(conversation.id, {
          role: 'user',
          content: trimmed,
          metadata: messageMetadata(userMessage),
        })
        const assistantPersisted = await appendConversationMessage(conversation.id, {
          role: 'assistant',
          content: '',
          metadata: messageMetadata({ ...assistantMessage, status: 'streaming' }),
        })
        setState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((item) => {
            if (item.id !== conversation.id) return item
            return {
              ...item,
              messages: item.messages.map((message) => {
                if (message.id === userMessage.id) return { ...message, id: userPersisted.message.id }
                if (message.id === assistantMessage.id) return { ...message, id: assistantPersisted.message.id }
                return message
              }),
            }
          }),
        }))
        runGeneration(
          conversation.id,
          assistantPersisted.message.id,
          [...kept, { ...userMessage, id: userPersisted.message.id }],
          current.modelId,
          current.imageModelId,
          mode,
        )
      } catch {
        runGeneration(
          conversation.id,
          assistantMessage.id,
          [...kept, userMessage],
          current.modelId,
          current.imageModelId,
          mode,
        )
      }
    })()
  }, [runGeneration])

  const newChat = useCallback(() => {
    if (phaseRef.current !== 'idle') cancelInFlight()
    const current = stateRef.current
    const existingEmpty = current.conversations.find((item) => item.messages.length === 0)
    if (existingEmpty) {
      setState((prev) => ({
        ...prev,
        mode: 'chat',
        activeId: existingEmpty.id,
        conversations: prev.conversations.filter((item) => item.messages.length > 0 || item.id === existingEmpty.id),
      }))
      return
    }

    void (async () => {
      try {
        const { conversation } = await createConversation({ title: 'New chat' })
        serverConversationIdsRef.current.add(conversation.id)
        loadedMessagesRef.current.add(conversation.id)
        const next = conversationFromApi(conversation, [])
        setState((prev) => ({
          ...prev,
          mode: 'chat',
          activeId: next.id,
          conversations: [next, ...prev.conversations.filter((item) => item.messages.length > 0)],
        }))
      } catch {
        const id = uid()
        setState((prev) => ({
          ...prev,
          mode: 'chat',
          activeId: id,
          conversations: [emptyConversation(id), ...prev.conversations.filter((item) => item.messages.length > 0)],
        }))
      }
    })()
  }, [cancelInFlight])

  const selectConversation = useCallback((id) => {
    if (id === stateRef.current.activeId && phaseRef.current === 'idle') return
    if (phaseRef.current !== 'idle') cancelInFlight()
    const conversation = stateRef.current.conversations.find((item) => item.id === id)
    setState((prev) => ({
      ...prev,
      mode: modeFromConversation(conversation),
      activeId: id,
      conversations: prev.conversations.filter((item) => item.messages.length > 0 || item.id === id),
    }))
    void loadConversationMessages(id).catch(() => {})
  }, [cancelInFlight, loadConversationMessages])

  const deleteConversation = useCallback((id) => {
    if (stateRef.current.activeId === id && phaseRef.current !== 'idle') cancelInFlight()
    const onServer = serverConversationIdsRef.current.has(id)
    serverConversationIdsRef.current.delete(id)
    loadedMessagesRef.current.delete(id)
    setState((prev) => ({
      ...prev,
      activeId: prev.activeId === id ? null : prev.activeId,
      conversations: prev.conversations.filter((item) => item.id !== id),
    }))
    if (onServer) {
      void deleteConversationApi(id).catch(() => {})
    }
  }, [cancelInFlight])

  const renameConversation = useCallback((id, title) => {
    const next = title.trim()
    if (!next) return
    patchConversation(id, (conversation) => ({ ...conversation, title: next }))
    if (serverConversationIdsRef.current.has(id)) {
      void patchConversationApi(id, { title: next }).catch(() => {})
    }
  }, [patchConversation])

  const togglePin = useCallback((id) => {
    const conversation = stateRef.current.conversations.find((item) => item.id === id)
    const pinned = !conversation?.pinned
    patchConversation(id, (item) => ({ ...item, pinned }))
    if (serverConversationIdsRef.current.has(id)) {
      void patchConversationApi(id, { pinned }).catch(() => {})
    }
  }, [patchConversation])

  const selectMode = useCallback((mode) => {
    if (mode !== 'chat' && mode !== 'image' && mode !== 'video') return
    setState((prev) => ({ ...prev, mode }))
  }, [])

  const selectImageModel = useCallback((imageModelId) => {
    const next = findImageModel(imageModelId)
    if (next.provider === 'puter') preloadPuterImage()
    setState((prev) => ({ ...prev, imageModelId: next.id }))
  }, [])

  useEffect(() => {
    if (findImageModel(state.imageModelId).provider === 'puter') preloadPuterImage()
  }, [state.imageModelId])

  useEffect(() => {
    let cancelled = false
    fetchAccountSettings()
      .then((data) => {
        if (cancelled) return
        const prefs = data.settings?.preferences
        if (!prefs) return
        setState((prev) => {
          const mode = prefs.defaultCreationMode
          const imageModelId = PREVIOUS_DEFAULT_IMAGE_MODEL_IDS.has(prefs.defaultImageModelId)
            ? DEFAULT_IMAGE_MODEL_ID
            : prefs.defaultImageModelId
          return {
            ...prev,
            mode: mode === 'image' || mode === 'video' || mode === 'chat' ? mode : prev.mode,
            imageModelId: IMAGE_MODELS.some((model) => model.id === imageModelId)
              ? imageModelId
              : prev.imageModelId,
          }
        })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const toggleFeedback = useCallback((messageId, value) => {
    const conversationId = stateRef.current.activeId
    if (!conversationId) return
    const conversation = stateRef.current.conversations.find((item) => item.id === conversationId)
    const message = conversation?.messages.find((item) => item.id === messageId)
    const feedback = message?.feedback === value ? null : value
    patchConversation(conversationId, (item) => ({
      ...item,
      messages: item.messages.map((entry) => (
        entry.id === messageId ? { ...entry, feedback } : entry
      )),
    }))
    if (message && serverConversationIdsRef.current.has(conversationId)) {
      void patchConversationMessage(conversationId, messageId, {
        metadata: messageMetadata({ ...message, feedback }),
      }).catch(() => {})
    }
  }, [patchConversation])

  const stop = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  const activeConversation = state.conversations.find((item) => item.id === state.activeId) ?? null
  const nextSidebar = sidebarList(state.conversations)
  const [sidebarConversations, setSidebarConversations] = useState(nextSidebar)
  if (!sameSidebar(sidebarConversations, nextSidebar)) {
    setSidebarConversations(nextSidebar)
  }

  return {
    conversations: state.conversations,
    sidebarConversations,
    activeConversation,
    modelId: state.modelId,
    imageModelId: state.imageModelId || DEFAULT_IMAGE_MODEL_ID,
    selectImageModel,
    mode: state.mode || 'chat',
    phase,
    busy: phase !== 'idle' || !hydrated,
    ready: hydrated,
    selectMode,
    newChat,
    selectConversation,
    deleteConversation,
    renameConversation,
    togglePin,
    sendMessage,
    stop,
    regenerate,
    editMessage,
    toggleFeedback,
  }
}
