import { apiFetch } from './api.js'
import { readFileAsBase64 } from './toolService.js'

/**
 * @param {File} file
 * @returns {Promise<string>}
 */
export async function transcribeSpeech(file) {
  const dataUrl = await readFileAsBase64(file)
  const result = await apiFetch('/api/ai/transcribe', {
    method: 'POST',
    body: JSON.stringify({
      audio: {
        name: file.name,
        type: file.type || 'audio/wav',
        dataUrl,
      },
    }),
  })
  const text = typeof result?.text === 'string' ? result.text.trim() : ''
  if (!text) {
    throw new Error('No speech was transcribed. Try again.')
  }
  return text
}
