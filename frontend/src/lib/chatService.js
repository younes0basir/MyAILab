import { formatBytes } from './format.js'
import { streamChatCompletion } from './chatGenerationService.js'
import { aspectFor, durationFor } from './scene.js'
import { sleep } from './sleep.js'

/**
 * Mock studio client for chat, images, and video.
 * Replace `streamChat` with a fetch that calls `onDelta` for each token,
 * returns the finished media payload, and honors `signal`.
 */

/**
 * Frontend routing decision.
 *
 * Explicit Image/Video composer modes go straight to the dedicated generation
 * endpoints. In Chat mode the frontend no longer guesses image/video intent from
 * keywords — it always streams through /api/ai/generations/chat and lets the
 * backend router (routeStudioTurn) decide whether to invoke the image or video
 * tool. This removes the "split brain" where the frontend and backend could
 * disagree on the same prompt.
 *
 * @param {'chat' | 'image' | 'video' | undefined} mode
 * @param {string} text
 * @returns {'chat' | 'image' | 'video'}
 */
export function resolveKind(mode, text) {
  if (mode === 'image') return 'image'
  if (mode === 'video') return 'video'
  return 'chat'
}

function lastUserMessage(messages) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === 'user') return messages[index]
  }
  return null
}

function quote(text) {
  return text.replace(/\s+/g, ' ').trim().slice(0, 220)
}

function fence(text) {
  return text.replaceAll('```', "'''").trim()
}

function attachmentSection(message) {
  const files = message?.attachments ?? []
  if (files.length === 0) return ''

  const items = files.map((file) => {
    const size = formatBytes(file.size)
    if (!file.excerpt) return `- **${file.name}** (${size})`
    const preview = fence(file.excerpt).split('\n').slice(0, 6).join('\n')
    return `- **${file.name}** (${size})\n\n\`\`\`\n${preview}\n\`\`\``
  })

  const noun = files.length === 1 ? 'this reference' : 'these references'
  return `I used ${noun}:\n\n${items.join('\n\n')}\n\n`
}

function chatReply(question, variant) {
  const quoted = quote(question)
  if (variant % 2 === 1) {
    return `We can keep talking, or turn this into a picture or a short clip.

> ${quoted || 'Tell me the idea.'}

When you are ready:

1. Stay in **Chat** to shape the idea
2. Switch to **Image** for a still
3. Switch to **Video** for a few seconds of motion

A subject, a light, and a mood are enough to start.`
  }

  return `I can help you think it through, then make the image or the video.

> ${quoted || 'Tell me the idea.'}

Useful details:

- who or what is in frame
- the light and the place
- still image, or a clip with a length

Ask for a portrait, a poster, or an 8 second shot whenever you want to leave the conversation and create.`
}

function imageReply(prompt, aspect, variant) {
  const frame = aspect === '9:16' ? 'vertical' : aspect === '16:9' ? 'wide' : 'square'
  const pass = variant % 2 === 1 ? 'Another pass' : 'Here is a still'
  return `${pass}, framed ${frame}.

> ${quote(prompt) || 'An image from your description.'}

Say if you want it closer, wider, or in a different light. Regenerating makes a new variation.`
}

/** Caption for a real generated image (FLUX / backend). */
export function imageResultCaption(prompt, variant = 0, modelName = 'Image') {
  const pass = variant % 2 === 1 ? 'Another pass' : 'Here is your image'
  const quoted = quote(prompt)
  return `${pass} with **${modelName}**, 1024×1024.

> ${quoted || 'From your description.'}

Regenerate for a new variation, or refine the prompt and send again.`
}

/** Caption for a real Agnes video. */
export function videoResultCaption(prompt, variant = 0, meta = {}) {
  const pass = variant % 2 === 1 ? 'Another cut' : 'Here is your video'
  const seconds = meta.seconds || '5'
  const size = meta.size || '720P'
  const aspect = meta.aspectRatio || '16:9'
  const quoted = quote(prompt)
  return `${pass} with **Agnes Video 2.5 Flash**, ${seconds}s ${size} ${aspect}.

> ${quoted || 'From your description.'}

Regenerate for a new variation, or refine the prompt and send again.`
}

function videoReply(prompt, duration, variant) {
  const pass = variant % 2 === 1 ? 'Another cut' : 'Here is a clip'
  return `${pass}, ${duration} seconds.

> ${quote(prompt) || 'A short video from your description.'}

The player below is a preview of the motion. Ask for a closer shot, a slower pace, or a different length.`
}

export function composeReply({ model, messages, variant = 0, mode = 'chat' }) {
  const message = lastUserMessage(messages)
  const text = message?.content ?? ''
  const kind = resolveKind(mode, text)
  const lead = attachmentSection(message)
  const local = model?.id === 'local' ? '\n\nThis draft stayed in the browser.' : ''

  if (kind === 'image') {
    const aspect = aspectFor(text, 'image')
    return {
      content: `${lead}${imageReply(text, aspect, variant)}${local}`,
      media: {
        kind: 'image',
        prompt: text || 'Untitled image',
        aspect,
        seed: variant + 1,
        duration: 0,
      },
    }
  }

  if (kind === 'video') {
    const aspect = aspectFor(text, 'video')
    const duration = durationFor(text)
    return {
      content: `${lead}${videoReply(text, duration, variant)}${local}`,
      media: {
        kind: 'video',
        prompt: text || 'Untitled video',
        aspect,
        seed: variant + 1,
        duration,
      },
    }
  }

  return {
    content: `${lead}${chatReply(text, variant)}${local}`,
    media: null,
  }
}

function delayFor(part) {
  if (!part.trim()) return 8
  if (part.length > 12) return 22
  return 12
}

export async function streamChat({
  model,
  messages,
  variant = 0,
  mode = 'chat',
  signal,
  onDelta,
  onStatus,
  conversationId,
}) {
  const message = lastUserMessage(messages)
  const text = message?.content ?? ''
  const kind = resolveKind(mode, text)

  if (kind === 'chat') {
    const history = messages
      .filter((entry) => entry && (entry.role === 'user' || entry.role === 'assistant'))
      .map((entry) => ({
        role: entry.role,
        content: typeof entry.content === 'string' ? entry.content : '',
        attachments: entry.attachments,
        mode: entry.mode,
      }))

    return streamChatCompletion({
      modelKey: model?.modelKey || undefined,
      messages: history,
      conversationId,
      signal,
      onDelta,
      onStatus,
    })
  }

  const result = composeReply({ model, messages, variant, mode })
  const parts = result.content.match(/\s+|\S+/g) ?? [result.content]

  for (const part of parts) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    await sleep(delayFor(part), signal)
    onDelta(part)
  }

  return result.media
}
