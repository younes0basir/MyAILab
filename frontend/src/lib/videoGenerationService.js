import { apiFetch } from './api.js'

/**
 * @param {string} text
 */
export function videoSeconds(text) {
  const match = String(text).match(/(\d+)\s*(?:s|sec|second|seconde)/i)
  if (!match) return '5'
  const value = Number(match[1])
  if (!Number.isInteger(value)) return '5'
  return String(Math.min(12, Math.max(4, value)))
}

/**
 * @param {string} text
 */
export function videoAspect(text) {
  if (/21:9|ultrawide/i.test(text)) return '21:9'
  if (/9:16|portrait|vertical|story|reel/i.test(text)) return '9:16'
  if (/3:4/.test(text)) return '3:4'
  if (/4:3/.test(text)) return '4:3'
  if (/1:1|square/i.test(text)) return '1:1'
  return '16:9'
}

/**
 * @param {object} input
 * @param {string} input.prompt
 * @param {string} [input.conversationId]
 * @param {number} [input.seed]
 * @param {AbortSignal} [input.signal]
 */
export async function generateVideo({ prompt, conversationId, seed, signal }) {
  const trimmed = prompt.trim()
  const body = {
    prompt: trimmed,
    mode: 'text',
    seconds: videoSeconds(trimmed),
    size: '720P',
    aspectRatio: videoAspect(trimmed),
  }
  if (conversationId) body.conversationId = conversationId
  if (Number.isInteger(seed) && seed >= 0) body.seed = seed

  return apiFetch('/api/ai/generations/video', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
}
