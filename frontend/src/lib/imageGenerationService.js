import { apiFetch } from './api.js'
import { findImageModelByKey } from '../data/imageModels.js'
import { createPuterImage } from './puterImage.js'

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
  const trimmed = prompt.trim()
  const body = { prompt: trimmed }
  if (modelKey) body.modelKey = modelKey
  if (conversationId) body.conversationId = conversationId
  if (Number.isInteger(seed) && seed >= 0) body.seed = seed

  if (modelKey && findImageModelByKey(modelKey).provider === 'puter') {
    const puterImage = await createPuterImage(trimmed, signal)
    body.imageBase64 = puterImage.imageBase64
  }

  return apiFetch('/api/ai/generations/image', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
}
