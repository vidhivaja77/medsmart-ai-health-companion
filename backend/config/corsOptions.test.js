import test from 'node:test'
import assert from 'node:assert/strict'
import { createCorsOptions } from './corsOptions.js'

function checkOrigin(options, origin) {
  return new Promise((resolve, reject) => {
    options.origin(origin, (error, allowed) => error ? reject(error) : resolve(allowed))
  })
}

test('development CORS allows loopback Vite origins on auto-selected ports', async () => {
  const options = createCorsOptions({ NODE_ENV: 'development' })
  assert.equal(await checkOrigin(options, 'http://localhost:5174'), true)
  assert.equal(await checkOrigin(options, 'http://127.0.0.1:5180'), true)
  await assert.rejects(checkOrigin(options, 'https://example.com'), /not allowed/)
})

test('production CORS only allows configured origins', async () => {
  const options = createCorsOptions({
    NODE_ENV: 'production',
    FRONTEND_ORIGINS: 'https://medsmart.example',
  })
  assert.equal(await checkOrigin(options, 'https://medsmart.example'), true)
  await assert.rejects(checkOrigin(options, 'http://localhost:5174'), /not allowed/)
})
