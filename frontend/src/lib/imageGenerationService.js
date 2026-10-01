import { apiFetch } from './api.js'

/**
 * @typedef {object} GenerateImageResponse
 * @property {{ id: string, status: string, modelName: string, creditsUsed: number, durationMs: number }} generation
 * @property {{ id: string, url: string, width: number, height: number }} asset
 * @property {{ url: string, width: number, height: number, seed: number, steps: number, prompt: string }} image
 */

/**
 * @param {object} input
 * @param {string} input.prompt
 * @param {string} [input.modelKey]
 * @param {string} [input.conversationId]
 * @param {number} [input.seed]
 * @param {AbortSignal} [input.signal]
 * @returns {Promise<GenerateImageResponse>}
 */
export async function generateImage({ prompt, modelKey, conversationId, seed, signal }) {
  const body = { prompt: prompt.trim() }
  if (modelKey) body.modelKey = modelKey
  if (conversationId) body.conversationId = conversationId
  if (Number.isInteger(seed) && seed >= 0) body.seed = seed

  return apiFetch('/api/ai/generations/image', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
}
