import { readFileAsBase64 } from './toolService.js'

const TEXT_FILE = /\.(md|markdown|txt|json|csv|js|jsx|ts|tsx|py|css|html|sql|ya?ml)$/i
const IMAGE_FILE = /\.(png|jpe?g|webp|gif)$/i
const SPEECH_FILE = /\.(wav|mp3|flac)$/i
const SPEECH_TYPES = new Set([
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mpeg',
  'audio/mp3',
  'audio/flac',
  'audio/x-flac',
])

export function isImageAttachment(file) {
  const type = typeof file?.type === 'string' ? file.type : ''
  const name = typeof file?.name === 'string' ? file.name : ''
  return type.startsWith('image/') || IMAGE_FILE.test(name)
}

export function isAudioAttachment(file) {
  const type = typeof file?.type === 'string' ? file.type.toLowerCase().split(';')[0].trim() : ''
  const name = typeof file?.name === 'string' ? file.name : ''
  return SPEECH_TYPES.has(type) || SPEECH_FILE.test(name)
}

export async function fileFromImageUrl(url, name = 'edit.jpg') {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error('Could not load that image.')
  }
  const blob = await response.blob()
  const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg'
  const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'
  const filename = IMAGE_FILE.test(name) ? name : `edit.${extension}`
  return new File([blob], filename, { type })
}

export async function readAttachment(entry) {
  const file = entry.file
  const textLike = file.type.startsWith('text/') || TEXT_FILE.test(file.name)
  const image = isImageAttachment(file)
  const audio = isAudioAttachment(file)
  let excerpt = ''
  let dataUrl = ''

  if (textLike && file.size <= 200_000) {
    try {
      excerpt = (await file.text()).slice(0, 1200)
    } catch {
      excerpt = ''
    }
  }

  if (image || audio) {
    dataUrl = await readFileAsBase64(file)
  }

  return {
    id: entry.key,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    excerpt,
    previewUrl: entry.previewUrl || '',
    dataUrl,
  }
}
