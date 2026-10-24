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

/** @typedef {object} BillingSummary
 * @property {{ code: string, name: string, description: string, priceCents: number, currency: string, billingInterval: string, monthlyCredits: number, limits: { maxChatRequests: number | null, maxImageGenerations: number | null, maxVideoGenerations: number | null, maxCodeRequests: number | null }, prioritySupport: boolean }} plan
 * @property {{ status: string, startedAt: string, currentPeriodStart: string | null, currentPeriodEnd: string | null, canceledAt: string | null, hasBillingPortal: boolean }} subscription
 * @property {{ balance: number, monthlyAllocation: number, lifetimeEarned: number, lifetimeUsed: number, nextResetAt: string | null }} credits
 * @property {string} displayPrice
 */

export function fetchAccountBilling() {
  return apiFetch('/api/account/billing')
}

export function fetchByokCatalog() {
  return apiFetch('/api/account/credentials/catalog')
}

export function fetchAccountCredentials() {
  return apiFetch('/api/account/credentials')
}

/** @param {{ providerCode: string, credentialLane: string, apiKey: string }} body */
export function saveAccountCredential(body) {
  return apiFetch('/api/account/credentials', {
    method: 'PUT',
    body: JSON.stringify(body),
  })
}

/** @param {string} providerCode @param {string} lane */
export function deleteAccountCredential(providerCode, lane) {
  return apiFetch(
    `/api/account/credentials/${encodeURIComponent(providerCode)}/${encodeURIComponent(lane)}`,
    { method: 'DELETE' },
  )
}
