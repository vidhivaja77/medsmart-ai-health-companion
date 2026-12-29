import test from 'node:test'
import assert from 'node:assert/strict'
import { collectPreferences } from './profileRoutes.js'

test('validates only supported theme and English language preferences', () => {
  assert.deepEqual(collectPreferences({ theme: 'dark', language: 'en' }), {
    fields: { theme: 'dark', language: 'en' },
  })
  assert.match(collectPreferences({ theme: 'sepia' }).error, /Theme must be light or dark/)
  assert.match(collectPreferences({ language: 'hi' }).error, /Language selection is invalid/)
  assert.match(collectPreferences({ notifications: { healthTips: true } }).error, /unsupported field/)
})
