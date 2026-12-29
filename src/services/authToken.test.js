import test from 'node:test'
import assert from 'node:assert/strict'
import { clearAuthToken, setAuthToken } from './authToken.js'

const STORAGE_KEY = 'medsmart_backend_access_token_v1'

function createSessionStorage() {
  const values = new Map()
  return {
    getItem(key) { return values.get(key) ?? null },
    setItem(key, value) { values.set(key, String(value)) },
    removeItem(key) { values.delete(key) },
  }
}

test('backend JWT survives a fresh module instance and is removed on logout', async () => {
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: createSessionStorage(),
  })

  try {
    clearAuthToken()
    setAuthToken('signed-backend-jwt')

    const refreshedAuthToken = await import(`./authToken.js?refresh=${Date.now()}`)
    assert.equal(refreshedAuthToken.getAuthToken(), 'signed-backend-jwt')

    refreshedAuthToken.clearAuthToken()
    assert.equal(globalThis.sessionStorage.getItem(STORAGE_KEY), null)
    const loggedOutAuthToken = await import(`./authToken.js?logout=${Date.now()}`)
    assert.equal(loggedOutAuthToken.getAuthToken(), '')
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'sessionStorage', originalStorage)
    else delete globalThis.sessionStorage
    clearAuthToken()
  }
})
