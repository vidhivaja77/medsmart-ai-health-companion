import { clearAuthToken, getAuthToken, setAuthToken } from './authToken.js'
import { DEFAULT_BACKEND_PORT, FALLBACK_BACKEND_PORT } from '../../shared/backendPorts.js'

export { clearAuthToken, getAuthToken, setAuthToken }

const configuredBaseUrl = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')
const localBackendUrls = [DEFAULT_BACKEND_PORT, FALLBACK_BACKEND_PORT].map((port) => `http://localhost:${port}`)
let discoveredBaseUrl = ''

async function getApiBaseUrl() {
  if (discoveredBaseUrl) return discoveredBaseUrl

  let configuredIsLocal = false
  if (configuredBaseUrl) {
    try {
      configuredIsLocal = ['localhost', '127.0.0.1'].includes(new URL(configuredBaseUrl).hostname)
    } catch {
      // Still try the configured value so the fetch produces a useful connection error.
    }
  }
  const candidateUrls = [...new Set([
    ...(configuredBaseUrl ? [configuredBaseUrl] : []),
    ...(configuredIsLocal || !configuredBaseUrl ? localBackendUrls : []),
  ])]

  for (const baseUrl of candidateUrls) {
    try {
      const response = await fetch(`${baseUrl}/api/health`, { headers: { Accept: 'application/json' } })
      const health = await response.json()
      if (response.ok && health.message === 'MedSmart backend is running.') {
        discoveredBaseUrl = baseUrl
        return baseUrl
      }
    } catch {
      // Try the backend's next configured local port.
    }
  }

  throw new Error('Could not connect to the MedSmart backend. Start it, or set VITE_API_BASE_URL to the backend origin for a custom or remote server.')
}

async function requestApi(path, { method, body, authenticated, optionalAuthentication = false, signal }) {
  const headers = { Accept: 'application/json' }
  const multipartBody = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !multipartBody) headers['Content-Type'] = 'application/json'
  if (authenticated || optionalAuthentication) {
    const token = getAuthToken()
    if (!token && authenticated) {
      const error = new Error('Your login session is missing or expired. Please log in again.')
      error.status = 401
      throw error
    }
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const baseUrl = await getApiBaseUrl()
  let response
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      ...(signal ? { signal } : {}),
      ...(body === undefined ? {} : { body: multipartBody ? body : JSON.stringify(body) }),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    discoveredBaseUrl = ''
    throw new Error('Could not connect to the MedSmart backend. Check the backend URL and try again.', { cause: error })
  }

  if (response.status === 204) return null

  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('The MedSmart backend returned an unreadable response.')
  }

  if (!response.ok) {
    if (response.status === 401 && (authenticated || optionalAuthentication)) clearAuthToken()
    const error = new Error(result.message || 'The request could not be completed. Please try again.')
    error.status = response.status
    throw error
  }

  return result
}

export function submitAuthRequest(path, body) {
  return requestApi(path, { method: 'POST', body, authenticated: false })
}

export function requestAuthenticatedApi(path, { method = 'GET', body, signal } = {}) {
  return requestApi(path, { method, body, authenticated: true, signal })
}

export function requestOptionalAuthenticatedApi(path, { method = 'GET', body } = {}) {
  return requestApi(path, { method, body, authenticated: false, optionalAuthentication: true })
}
