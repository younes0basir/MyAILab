const PUTER_SRC = 'https://js.puter.com/v2/'

/** @type {Promise<any> | null} */
let loading = null

function loadPuter() {
  if (window.puter?.ai?.txt2img) return Promise.resolve(window.puter)
  if (loading) return loading

  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = PUTER_SRC
    script.async = true
    script.onload = () => {
      if (window.puter?.ai?.txt2img) {
        resolve(window.puter)
        return
      }
      loading = null
      reject(new Error('Puter loaded without image generation.'))
    }
    script.onerror = () => {
      loading = null
      reject(new Error('Could not load Puter.'))
    }
    document.head.appendChild(script)
  })

  return loading
}

/**
 * @param {unknown} error
 */
function puterMessage(error) {
  if (error && typeof error === 'object' && 'message' in error && error.message) {
    return String(error.message)
  }
  return 'Puter image generation failed.'
}

/**
 * @param {HTMLImageElement} image
 */
function waitForImage(image) {
  if (image.complete && image.naturalWidth > 0) return Promise.resolve(image)
  return new Promise((resolve, reject) => {
    image.addEventListener('load', () => resolve(image), { once: true })
    image.addEventListener('error', () => reject(new Error('Puter returned an image that failed to load.')), { once: true })
  })
}

/**
 * @param {unknown} value
 * @returns {Promise<HTMLImageElement>}
 */
async function asImageElement(value) {
  if (value instanceof HTMLImageElement) return waitForImage(value)
  const src = value && typeof value === 'object' && 'src' in value ? String(value.src ?? '') : ''
  if (!src) throw new Error('Puter did not return an image.')
  const image = new Image()
  image.src = src
  return waitForImage(image)
}

/**
 * @param {HTMLImageElement} image
 */
async function imageToBlob(image) {
  const src = image.currentSrc || image.src
  if (!src) throw new Error('Puter returned an image without a source.')

  if (src.startsWith('data:') || src.startsWith('blob:')) {
    const response = await fetch(src)
    return response.blob()
  }

  try {
    const response = await fetch(src)
    if (response.ok) return response.blob()
  } catch {
    // Hosted Puter URLs may block a direct fetch. Draw a CORS-enabled copy instead.
  }

  const copy = new Image()
  copy.crossOrigin = 'anonymous'
  await new Promise((resolve, reject) => {
    copy.onload = () => resolve()
    copy.onerror = () => reject(new Error('Could not read the Puter image.'))
    copy.src = src
  })

  const canvas = document.createElement('canvas')
  canvas.width = copy.naturalWidth
  canvas.height = copy.naturalHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not read the Puter image.')

  try {
    context.drawImage(copy, 0, 0)
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((next) => {
        if (next) resolve(next)
        else reject(new Error('Could not read the Puter image.'))
      }, 'image/png')
    })
    return blob
  } catch {
    throw new Error('Could not read the Puter image.')
  }
}

/**
 * @param {Blob} blob
 */
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('Could not read the generated image.'))
    reader.readAsDataURL(blob)
  })
}

/** Load the Puter script ahead of the first generation so sign-in can open from the send click. */
export function preloadPuterImage() {
  loadPuter().catch(() => {})
}

/**
 * Generate with Puter's default model. The first call may ask the user to sign in to Puter.
 * @param {string} prompt
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ imageBase64: string, width: number, height: number }>}
 */
export async function createPuterImage(prompt, signal) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  const puter = await loadPuter()
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  let image
  try {
    image = await puter.ai.txt2img(prompt)
  } catch (error) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    throw new Error(puterMessage(error))
  }

  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  const element = await asImageElement(image)
  const blob = await imageToBlob(element)
  const imageBase64 = await blobToBase64(blob)
  return {
    imageBase64,
    width: element.naturalWidth || element.width || 0,
    height: element.naturalHeight || element.height || 0,
  }
}
