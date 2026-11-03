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
 * @param {number} [input.steps]
 * @param {number} [input.cfgScale]
 * @param {string} [input.sourceImageBase64]
 * @param {string[]} [input.referenceImagesBase64]
 * @param {AbortSignal} [input.signal]
 * @returns {Promise<GenerateImageResponse>}
 */
export async function generateImage({
  prompt,
  modelKey,
  conversationId,
  seed,
  steps,
  cfgScale,
  sourceImageBase64,
  referenceImagesBase64,
  signal,
}) {
  const model = modelKey ? findImageModelByKey(modelKey) : null
  const trimmed = (prompt ?? '').trim()
  /** @type {Record<string, unknown>} */
  const body = {}
  if (trimmed) body.prompt = trimmed
  if (modelKey) body.modelKey = modelKey
  if (conversationId) body.conversationId = conversationId
  if (Number.isInteger(seed) && seed >= 0) body.seed = seed
  if (Number.isInteger(steps) && steps >= 1) body.steps = steps
  if (typeof cfgScale === 'number' && !Number.isNaN(cfgScale)) body.cfgScale = cfgScale
  if (typeof sourceImageBase64 === 'string' && sourceImageBase64.trim()) {
    body.sourceImageBase64 = sourceImageBase64.trim()
  }
  if (Array.isArray(referenceImagesBase64) && referenceImagesBase64.length > 0) {
    body.referenceImagesBase64 = referenceImagesBase64
  }

  if (modelKey && model?.provider === 'puter') {
    if (!trimmed) {
      throw new Error('Prompt is required for Puter image generation.')
    }
    const puterImage = await createPuterImage(trimmed, signal)
    body.imageBase64 = puterImage.imageBase64
  }

  return apiFetch('/api/ai/generations/image', {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  })
}
