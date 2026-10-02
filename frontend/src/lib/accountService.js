import { apiFetch } from './api.js'

export function fetchAccountSettings() {
  return apiFetch('/api/account/settings')
}

/** @param {Record<string, unknown>} body */
export function updateAccountSettings(body) {
  return apiFetch('/api/account/settings', {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

/** @param {{ currentPassword: string, newPassword: string }} body */
export function changeAccountPassword(body) {
  return apiFetch('/api/account/password', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/** @param {{ password: string }} body */
export function deleteAccount(body) {
  return apiFetch('/api/account', {
    method: 'DELETE',
    body: JSON.stringify(body),
  })
}

export function fetchAccountSessions() {
  return apiFetch('/api/account/sessions')
}

export function revokeOtherSessions() {
  return apiFetch('/api/account/sessions', { method: 'DELETE' })
}

/** @param {string} sessionId */
export function revokeSession(sessionId) {
  return apiFetch(`/api/account/sessions/${sessionId}`, { method: 'DELETE' })
}
