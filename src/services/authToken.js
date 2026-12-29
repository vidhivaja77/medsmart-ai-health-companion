const ACCESS_TOKEN_KEY = 'medsmart_backend_access_token_v1'
let accessToken = ''

function getSessionStorage() {
  try {
    return globalThis.sessionStorage || null
  } catch {
    return null
  }
}

export function setAuthToken(token) {
  accessToken = typeof token === 'string' ? token : ''
  try {
    const storage = getSessionStorage()
    if (!storage) return
    if (accessToken) storage.setItem(ACCESS_TOKEN_KEY, accessToken)
    else storage.removeItem(ACCESS_TOKEN_KEY)
  } catch {
    // Keep the in-memory token available if browser storage is unavailable.
  }
}

export function getAuthToken() {
  try {
    const storedToken = getSessionStorage()?.getItem(ACCESS_TOKEN_KEY)
    if (storedToken) {
      accessToken = storedToken
      return storedToken
    }
  } catch {
    // Fall back to the in-memory token if browser storage is unavailable.
  }
  return accessToken
}

export function clearAuthToken() {
  accessToken = ''
  try {
    getSessionStorage()?.removeItem(ACCESS_TOKEN_KEY)
  } catch {
    // The token is cleared from memory even if browser storage is unavailable.
  }
}
