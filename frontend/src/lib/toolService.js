import { apiFetch } from './api.js'
import { createPuterImage } from './puterImage.js'

export async function fetchTools() {
  return apiFetch('/api/ai/tools')
}

/**
 * @param {string} toolId
 */
export async function fetchTool(toolId) {
  return apiFetch(`/api/ai/tools/${encodeURIComponent(toolId)}`)
}

/**
 * @param {string} imageBase64
 */
function stripDataUrl(imageBase64) {
  const trimmed = imageBase64.trim()
  const match = trimmed.match(/^data:[^;]+;base64,(.+)$/i)
  return match ? match[1] : trimmed
}

/**
 * Read a File as raw base64 (no data URL prefix).
 * @param {File} file
 */
export function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      resolve(stripDataUrl(result))
    }
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file.'))
    reader.readAsDataURL(file)
  })
}

/**
 * @param {string} toolId
 * @param {Record<string, unknown>} fields
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function runTool(toolId, fields, options = {}) {
  /** @type {Record<string, unknown>} */
  const body = { ...fields }

  if (toolId === 'image.generate.puter') {
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
    if (!prompt) {
      throw new Error('Prompt is required.')
    }
    const puterImage = await createPuterImage(prompt, options.signal)
    body.imageBase64 = puterImage.imageBase64
  }

  return apiFetch(`/api/ai/tools/${encodeURIComponent(toolId)}`, {
    method: 'POST',
    body: JSON.stringify(body),
    signal: options.signal,
  })
}
