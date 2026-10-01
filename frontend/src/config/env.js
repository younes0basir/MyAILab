const raw = import.meta.env.VITE_API_URL

/**
 * API origin for fetch calls.
 * - Development: leave VITE_API_URL empty to use relative `/api/*` (Vite proxy → backend).
 * - Production: set VITE_API_URL to your deployed API origin (no trailing slash).
 */
export const API_BASE_URL =
  typeof raw === 'string' && raw.trim() !== '' ? raw.replace(/\/$/, '') : ''

export function apiUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE_URL}${normalized}`
}
