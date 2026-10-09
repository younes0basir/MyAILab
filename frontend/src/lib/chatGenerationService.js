import { apiUrl } from '../config/env.js'
import { ApiError } from './api.js'

/**
 * @param {ReadableStreamDefaultReader<Uint8Array>} reader
 * @param {AbortSignal | undefined} signal
 * @param {(event: Record<string, unknown>) => void} onEvent
 */
async function readSseStream(reader, signal, onEvent) {
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    while (true) {
      const boundary = buffer.indexOf('\n\n')
      if (boundary < 0) break
      const chunk = buffer.slice(0, boundary)
      buffer = buffer.slice(boundary + 2)

      for (const line of chunk.split('\n')) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const payload = trimmed.slice(5).trim()
        if (!payload) continue
        try {
          onEvent(JSON.parse(payload))
        } catch {
          // ignore malformed chunks
        }
      }
    }
  }
}

/**
 * @param {object} input
 * @param {string} [input.modelKey]
 * @param {Array<{ role: string, content: string, attachments?: unknown[], mode?: string }>} input.messages
 * @param {string} [input.conversationId]
 * @param {AbortSignal} [input.signal]
 * @param {(delta: string) => void} input.onDelta
 * @param {(status: string) => void} [input.onStatus]
 */
export async function streamChatCompletion(input) {
  const response = await fetch(apiUrl('/api/ai/generations/chat'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      modelKey: input.modelKey,
      messages: input.messages,
      conversationId: input.conversationId,
    }),
    signal: input.signal,
  })

  if (!response.ok) {
    const text = await response.text()
    let message = text || response.statusText
    try {
      const data = JSON.parse(text)
      if (data && typeof data.error === 'string') message = data.error
    } catch {
      // keep text
    }
    throw new ApiError(response.status, message)
  }

  if (!response.body) {
    throw new ApiError(502, 'Chat stream returned no body.')
  }

  let streamError = null
  let media = null
  await readSseStream(response.body.getReader(), input.signal, (event) => {
    if (typeof event.delta === 'string' && event.delta) {
      input.onDelta(event.delta)
    }
    if (event.status === 'image' || event.status === 'video') {
      input.onStatus?.(event.status)
    }
    if (event.media && typeof event.media === 'object' && typeof event.media.kind === 'string') {
      media = event.media
    }
    if (typeof event.error === 'string') {
      streamError = event.error
    }
  })

  if (streamError) {
    throw new ApiError(502, streamError)
  }

  return media
}
