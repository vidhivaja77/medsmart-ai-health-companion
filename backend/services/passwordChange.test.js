import test from 'node:test'
import assert from 'node:assert/strict'
import bcrypt from 'bcryptjs'
import { changeUserPassword } from './passwordChange.js'

test('password change verifies current password, hashes the replacement, and scopes update to verified user', async () => {
  const originalHash = await bcrypt.hash('current-passphrase', 4)
  const calls = []
  const model = {
    async findById(id) {
      calls.push(['findById', id])
      return { password: originalHash }
    },
    findOneAndUpdate(...args) {
      calls.push(args)
      return { select(fields) { calls.push(fields); return Promise.resolve({ id: 'user-A' }) } }
    },
  }

  assert.deepEqual(await changeUserPassword(model, 'user-A', 'current-passphrase', 'replacement-passphrase'), { id: 'user-A' })
  assert.equal(calls[0][1], 'user-A')
  assert.equal(calls[1][0]._id, 'user-A')
  assert.equal(calls[1][0].password, originalHash)
  assert.notEqual(calls[1][1].$set.password, 'replacement-passphrase')
  assert.equal(await bcrypt.compare('replacement-passphrase', calls[1][1].$set.password), true)
})

test('password change rejects an incorrect current password without writing', async () => {
  const model = {
    async findById() { return { password: await bcrypt.hash('current-passphrase', 4) } },
    findOneAndUpdate() { assert.fail('must not update without current password verification') },
  }
  await assert.rejects(
    changeUserPassword(model, 'user-A', 'wrong-password', 'replacement-passphrase'),
    { code: 'incorrect_current_password' },
  )
})

test('password change enforces a bcrypt-compatible length range', async () => {
  const model = { findById() { assert.fail('invalid password must be rejected before lookup') } }
  await assert.rejects(changeUserPassword(model, 'user-A', 'current', 'short'), { code: 'invalid_new_password' })
  await assert.rejects(changeUserPassword(model, 'user-A', 'current', 'x'.repeat(73)), { code: 'invalid_new_password' })
})
