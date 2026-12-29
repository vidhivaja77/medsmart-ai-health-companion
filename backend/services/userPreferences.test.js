import test from 'node:test'
import assert from 'node:assert/strict'
import { saveUserPreferences } from './userPreferences.js'

test('preferences are persisted only to the verified user id', async () => {
  const calls = []
  const user = { id: 'verified-user', preferences: { theme: 'dark', language: 'en' } }
  const model = {
    findByIdAndUpdate(...args) {
      calls.push(args)
      return { select(fields) { calls.push(fields); return Promise.resolve(user) } }
    },
  }

  assert.equal(await saveUserPreferences(model, 'verified-user', { theme: 'dark', language: 'en' }), user)
  assert.deepEqual(calls, [
    ['verified-user', { $set: { 'preferences.theme': 'dark', 'preferences.language': 'en' }, $unset: { 'preferences.notifications': 1 } }, { returnDocument: 'after', runValidators: true, context: 'query' }],
    '_id name email profile preferences',
  ])
})
