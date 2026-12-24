import { apiUrl } from '../config/env.js'

export class ApiError extends Error {
  /** @param {number} status */
  constructor(status, message) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/**
 * @template T
 * @param {string} path
 * @param {RequestInit} [init]
 * @returns {Promise<T>}
 */
const GATEWAY_RETRY_STATUSES = new Set([502, 503, 504])

export async function apiFetch(path, init = {}) {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const requestInit = {
    ...init,
    headers,
    credentials: init.credentials ?? 'include',
  }
  const retryable = !init.method || ['GET', 'HEAD', 'OPTIONS'].includes(init.method.toUpperCase())

  let response
  for (let attempt = 0; attempt < (retryable ? 2 : 1); attempt += 1) {
    try {
      response = await fetch(apiUrl(path), requestInit)
    } catch (err) {
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 300))
        continue
      }
      throw err
    }
    if (retryable && attempt === 0 && GATEWAY_RETRY_STATUSES.has(response.status)) {
      await new Promise((resolve) => setTimeout(resolve, 300))
      continue
    }
    break
  }

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data
        ? String(data.error)
        : text || response.statusText
    throw new ApiError(response.status, message)
  }

  return /** @type {T} */ (data)
}
