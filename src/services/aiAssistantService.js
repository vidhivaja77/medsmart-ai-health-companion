import { requestAuthenticatedApi } from './authService.js'
import { localDateKey } from '../utils/reminderSchedule.js'

export class AiAssistantApiError extends Error {
  constructor(message, { status = 0, code = 'api_error' } = {}) {
    super(message)
    this.name = 'AiAssistantApiError'
    this.status = status
    this.code = code
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  try {
    return await requestAuthenticatedApi(path, { method, body, signal })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    const status = error.status || 0
    const code = status === 401 ? 'unauthorized'
      : status === 403 ? 'forbidden'
        : status === 404 ? 'not_found'
          : status === 503 || status >= 500 ? 'server_error'
            : status === 0 && error.message?.includes('connect') ? 'connection_unavailable'
              : 'api_error'
    throw new AiAssistantApiError(error.message || 'The assistant request failed. Please try again.', { status, code })
  }
}

export function sendAiMessage({ message, conversationId, signal }) {
  return request('/api/ai/chat', {
    method: 'POST',
    body: { message, localDate: localDateKey(new Date()), ...(conversationId ? { conversationId } : {}) },
    signal,
  })
}

export async function listAiConversations({ signal } = {}) {
  const result = await request('/api/ai/conversations', { signal })
  return Array.isArray(result?.conversations) ? result.conversations : []
}

export async function getAiConversation(id, { signal } = {}) {
  const result = await request(`/api/ai/conversations/${encodeURIComponent(id)}`, { signal })
  return result?.conversation || result
}

export function deleteAiConversation(id) {
  return request(`/api/ai/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
