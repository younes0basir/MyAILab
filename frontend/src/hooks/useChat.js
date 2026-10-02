import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_IMAGE_MODEL_ID,
  findImageModel,
  findImageModelByKey,
  IMAGE_MODELS,
} from '../data/imageModels.js'
import { findModel, MODELS } from '../data/models.js'
import { ApiError } from '../lib/api.js'
import { fetchAccountSettings } from '../lib/accountService.js'
import { imageResultCaption, resolveKind, streamChat, videoResultCaption } from '../lib/chatService.js'
import { generateImage } from '../lib/imageGenerationService.js'
import { preloadPuterImage } from '../lib/puterImage.js'
import { generateVideo } from '../lib/videoGenerationService.js'
import { sleep } from '../lib/sleep.js'

const STORAGE_KEY = 'myailab.chat.v2'

const VIDEO_ASPECTS = new Set(['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'])

function cleanMedia(media) {
  if (!media || (media.kind !== 'image' && media.kind !== 'video')) return null
  const aspect = media.kind === 'video'
    ? (VIDEO_ASPECTS.has(media.aspect) ? media.aspect : '16:9')
    : (media.aspect === '16:9' || media.aspect === '9:16' ? media.aspect : '1:1')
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

function lastUserPrompt(messages) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') {
      return typeof messages[index].content === 'string' ? messages[index].content.trim() : ''
    }
  }
  return ''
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

function loadStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!Array.isArray(data.conversations)) return null
    const conversations = normalize(data.conversations)
    const activeId = conversations.some((conversation) => conversation.id === data.activeId) ? data.activeId : null
    return {
      conversations,
      activeId,
      modelId: MODELS.some((model) => model.id === data.modelId) ? data.modelId : 'gpt',
      imageModelId: IMAGE_MODELS.some((model) => model.id === data.imageModelId)
        ? data.imageModelId
        : DEFAULT_IMAGE_MODEL_ID,
      mode: data.mode === 'image' || data.mode === 'video' ? data.mode : 'chat',
    }
  } catch {
    return null
  }
}

function createInitial() {
  return loadStored() ?? {
    conversations: [],
    activeId: null,
    modelId: 'gpt',
    imageModelId: DEFAULT_IMAGE_MODEL_ID,
    mode: 'chat',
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

function persistable(state) {
  return {
    ...state,
    conversations: state.conversations.map((conversation) => ({
      ...conversation,
      messages: conversation.messages.map((message) => {
        if (!message.attachments?.length) return message
        return {
          ...message,
          attachments: message.attachments.map((file) => withoutPreview(file)),
        }
      }),
    })),
  }
}

export function useChat() {
  const [state, setState] = useState(createInitial)
  const [phase, setPhase] = useState('idle')
  const stateRef = useRef(state)
  const phaseRef = useRef(phase)
  const runRef = useRef(0)
  const abortRef = useRef(null)
  const variantRef = useRef({})

  stateRef.current = state
  phaseRef.current = phase

  useEffect(() => {
    const streaming = state.conversations.some((conversation) => (
      conversation.messages.some((message) => message.status === 'streaming')
    ))
    if (streaming) return undefined
    const handle = window.setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable(state)))
    }, 200)
    return () => window.clearTimeout(handle)
  }, [state])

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
      const task = resolveKind(mode, lastUserPrompt(history))
      try {
        if (task === 'image') {
          const prompt = lastUserPrompt(history)
          if (!prompt) {
            acc = 'Describe the image you want to create.'
          } else {
            const seed = variant > 0 ? variant : 0
            const result = await generateImage({
              prompt,
              modelKey: imageModel.modelKey,
              conversationId,
              seed,
              signal: controller.signal,
            })
            if (runId !== runRef.current) return
            const resultModel = findImageModelByKey(result.generation?.modelKey ?? imageModel.modelKey)
            acc = imageResultCaption(result.image.prompt || prompt, variant, resultModel.name)
            media = {
              kind: 'image',
              prompt: result.image.prompt || prompt,
              aspect: '1:1',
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
          await sleep(600, controller.signal)
          if (runId !== runRef.current) return
          setPhase('streaming')
          media = await streamChat({
            model,
            messages: history,
            variant,
            mode,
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
          })
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          // User stopped generation.
        } else if (err instanceof ApiError) {
          if (err.status === 401) {
            acc = task === 'video'
              ? 'Sign in to create videos with Agnes.'
              : 'Sign in to create images.'
          } else {
            acc = err.message || (task === 'video' ? 'Video generation failed.' : 'Image generation failed.')
          }
        } else if (task === 'video') {
          acc = 'Video generation failed. Try again in a moment.'
        } else if (task === 'image') {
          acc = err instanceof Error && err.message
            ? err.message
            : 'Image generation failed. Try again in a moment.'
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
            flush(stopped ? 'stopped' : 'complete', stopped ? null : media)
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
    if (phaseRef.current !== 'idle') return
    if (!trimmed && attachments.length === 0) return

    const current = stateRef.current
    let conversationId = current.activeId
    let conversation = current.conversations.find((item) => item.id === conversationId)
    if (!conversation) {
      conversationId = uid()
      conversation = emptyConversation(conversationId)
    }

    const mode = current.mode || 'chat'
    const userMessage = {
      id: uid(),
      role: 'user',
      content: trimmed,
      mode,
      attachments,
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
    const history = [...conversation.messages, userMessage]
    const modelId = current.modelId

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

    runGeneration(conversationId, assistantMessage.id, history, modelId, current.imageModelId, mode)
  }, [runGeneration])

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

    runGeneration(conversation.id, assistantId, history, current.modelId, current.imageModelId, mode)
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

    runGeneration(conversation.id, assistantMessage.id, [...kept, userMessage], current.modelId, current.imageModelId, mode)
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

    const id = uid()
    setState((prev) => ({
      ...prev,
      mode: 'chat',
      activeId: id,
      conversations: [emptyConversation(id), ...prev.conversations.filter((item) => item.messages.length > 0)],
    }))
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
  }, [cancelInFlight])

  const deleteConversation = useCallback((id) => {
    if (stateRef.current.activeId === id && phaseRef.current !== 'idle') cancelInFlight()
    setState((prev) => ({
      ...prev,
      activeId: prev.activeId === id ? null : prev.activeId,
      conversations: prev.conversations.filter((item) => item.id !== id),
    }))
  }, [cancelInFlight])

  const renameConversation = useCallback((id, title) => {
    const next = title.trim()
    if (!next) return
    patchConversation(id, (conversation) => ({ ...conversation, title: next }))
  }, [patchConversation])

  const togglePin = useCallback((id) => {
    patchConversation(id, (conversation) => ({
      ...conversation,
      pinned: !conversation.pinned,
    }))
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
    if (localStorage.getItem(STORAGE_KEY)) return undefined
    fetchAccountSettings()
      .then((data) => {
        if (cancelled) return
        const prefs = data.settings?.preferences
        if (!prefs) return
        setState((prev) => {
          const mode = prefs.defaultCreationMode
          const imageModelId = prefs.defaultImageModelId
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
    patchConversation(conversationId, (conversation) => ({
      ...conversation,
      messages: conversation.messages.map((message) => (
        message.id === messageId
          ? { ...message, feedback: message.feedback === value ? null : value }
          : message
      )),
    }))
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
    busy: phase !== 'idle',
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
