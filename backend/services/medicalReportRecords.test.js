import test from 'node:test'
import assert from 'node:assert/strict'
import { findUserDoseRecords, findUserPrescriptions } from './medicalReportRecords.js'

function createModelStub(rows) {
  const calls = []
  return {
    calls,
    find(filter) {
      calls.push({ filter })
      return { sort(sortOrder) { calls[calls.length - 1].sort = sortOrder; return rows } }
    },
  }
}

test('prescription retrieval filters by the authenticated user and sorts by upload date', async () => {
  const rows = [{ id: 'owned-rx' }]
  const model = createModelStub(rows)
  assert.equal(await findUserPrescriptions(model, 'verified-user-id'), rows)
  assert.deepEqual(model.calls, [{ filter: { user: 'verified-user-id' }, sort: { createdAt: -1 } }])
})

test('dose history retrieval filters by the authenticated user and sorts persisted reminders', async () => {
  const rows = [{ id: 'owned-dose', status: 'Taken' }]
  const model = createModelStub(rows)
  assert.equal(await findUserDoseRecords(model, 'verified-user-id'), rows)
  assert.deepEqual(model.calls, [{ filter: { user: 'verified-user-id' }, sort: { date: -1, createdAt: -1 } }])
})
