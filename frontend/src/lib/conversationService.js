import { apiFetch } from './api.js'

export function listConversations() {
  return apiFetch('/api/conversations')
}

/** @param {{ title?: string, projectId?: string }} [body] */
export function createConversation(body) {
  return apiFetch('/api/conversations', {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  })
}

/** @param {string} conversationId */
export function fetchConversation(conversationId) {
  return apiFetch(`/api/conversations/${conversationId}`)
}

/**
 * @param {string} conversationId
 * @param {{ title?: string, pinned?: boolean, archived?: boolean }} body
 */
export function patchConversation(conversationId, body) {
  return apiFetch(`/api/conversations/${conversationId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

/** @param {string} conversationId */
export function deleteConversationApi(conversationId) {
  return apiFetch(`/api/conversations/${conversationId}`, { method: 'DELETE' })
}

/**
 * @param {string} conversationId
 * @param {{ role: 'user' | 'assistant', content: string, metadata?: Record<string, unknown> }} body
 */
/** @param {string} conversationId @param {string} fromMessageId */
export function truncateConversationMessages(conversationId, fromMessageId) {
  return apiFetch(`/api/conversations/${conversationId}/messages/truncate`, {
    method: 'POST',
    body: JSON.stringify({ fromMessageId }),
  })
}

export function appendConversationMessage(conversationId, body) {
  return apiFetch(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

/**
 * @param {string} conversationId
 * @param {string} messageId
 * @param {{ content?: string, metadata?: Record<string, unknown> }} body
 */
export function patchConversationMessage(conversationId, messageId, body) {
  return apiFetch(`/api/conversations/${conversationId}/messages/${messageId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

function toTimestamp(value) {
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = Date.parse(String(value))
    return Number.isFinite(parsed) ? parsed : Date.now()
  }
  return Date.now()
}

/** @param {Record<string, unknown>} row */
export function conversationFromApi(row, messages = []) {
  return {
    id: row.id,
    title: typeof row.title === 'string' && row.title.trim() ? row.title : 'New chat',
    pinned: Boolean(row.pinned),
    createdAt: toTimestamp(row.createdAt),
    updatedAt: toTimestamp(row.updatedAt),
    messages: messages.map((message) => ({
      id: message.id,
      role: message.role === 'user' ? 'user' : 'assistant',
      content: typeof message.content === 'string' ? message.content : '',
      createdAt: toTimestamp(message.createdAt),
      attachments: Array.isArray(message.attachments) ? message.attachments : [],
      feedback: message.feedback === 'like' || message.feedback === 'dislike' ? message.feedback : null,
      status: message.role === 'assistant' ? (message.status || 'complete') : undefined,
      modelId: typeof message.modelId === 'string' ? message.modelId : undefined,
      mode: message.mode === 'image' || message.mode === 'video' ? message.mode : message.mode === 'chat' ? 'chat' : undefined,
      task: message.task === 'image' || message.task === 'video' ? message.task : 'chat',
      media: message.media && typeof message.media === 'object' ? message.media : null,
    })),
  }
}
