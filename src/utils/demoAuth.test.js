import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import {
  clearDemoSession,
  createDemoSession,
  demoAuthStorageKeys,
  findDemoAccount,
  getDemoAccounts,
  getDemoSessionUser,
  registerDemoAccount,
  verifyDemoPassword,
  updateDemoAccountProfile,
} from './demoAuth.js'
import { getDemoDoseHistory, getDemoMedicines, replaceDemoMedicines, saveDemoDoseStatus, saveDemoMedicines } from './demoMedicines.js'

const storageValues = new Map()
globalThis.localStorage = {
  getItem: (key) => storageValues.get(key) ?? null,
  setItem: (key, value) => storageValues.set(key, String(value)),
  removeItem: (key) => storageValues.delete(key),
}

beforeEach(() => storageValues.clear())

async function addDemoAccount() {
  return registerDemoAccount({ fullName: '  Dana Example  ', email: 'Dana@example.com ', password: 'demo-pass-123' })
}

test('signup saves normalized profile data and a verifier, not the plaintext password', async () => {
  const { account, error } = await addDemoAccount()

  assert.equal(error, '')
  assert.equal(account.fullName, 'Dana Example')
  assert.equal(account.email, 'dana@example.com')
  assert.equal(account.demoCredential.scheme, 'PBKDF2-SHA-256')
  assert.equal(getDemoAccounts().length, 1)
  assert.equal(storageValues.get(demoAuthStorageKeys.accounts).includes('demo-pass-123'), false)
})

test('signup rejects an email already registered, regardless of case', async () => {
  await addDemoAccount()
  const result = await registerDemoAccount({ fullName: 'Other User', email: 'DANA@EXAMPLE.COM', password: 'another-password' })

  assert.equal(result.account, null)
  assert.match(result.error, /already registered/i)
  assert.equal(getDemoAccounts().length, 1)
})

test('login checks credentials, session survives reload reads, and logout preserves the account', async () => {
  const { account } = await addDemoAccount()
  const savedAccount = findDemoAccount('DANA@example.com')

  assert.equal(await verifyDemoPassword(savedAccount, 'wrong-password'), false)
  assert.equal(await verifyDemoPassword(savedAccount, 'demo-pass-123'), true)

  createDemoSession(account)
  assert.equal(getDemoSessionUser()?.email, 'dana@example.com')
  assert.equal(getDemoSessionUser()?.fullName, 'Dana Example')

  clearDemoSession()
  assert.equal(getDemoSessionUser(), null)
  assert.equal(findDemoAccount('dana@example.com')?.fullName, 'Dana Example')
})

test('selected demo medicines persist for the account and duplicate entries are skipped', () => {
  const medicines = [{ name: 'Vitamin D3', strength: '60,000 IU', dosage: '1 tablet', frequency: 'Once a week', selected: true }]
  const firstSave = saveDemoMedicines('dana@example.com', medicines)
  const secondSave = saveDemoMedicines('DANA@example.com', medicines)

  assert.equal(firstSave.addedCount, 1)
  assert.equal(secondSave.addedCount, 0)
  assert.equal(secondSave.duplicateCount, 1)
  assert.equal(getDemoMedicines('dana@example.com').length, 1)
  assert.equal(getDemoMedicines('other@example.com').length, 0)
})

test('medicine edits, completion, schedules, and deletion persist in the shared account store', () => {
  const { medicines } = saveDemoMedicines('dana@example.com', [
    { name: 'Paracetamol', strength: '500 mg', dosage: '1 tablet', frequency: '3 times a day', schedule: ['08:00 AM', '02:00 PM', '08:00 PM'] },
    { name: 'Vitamin D3', strength: '60,000 IU', dosage: '1 tablet', frequency: 'Once a week' },
  ])

  const edited = { ...medicines[0], dosage: '2 tablets', status: 'Completed' }
  replaceDemoMedicines('dana@example.com', [edited, medicines[1]])
  const afterRefresh = getDemoMedicines('dana@example.com')

  assert.equal(afterRefresh[0].dosage, '2 tablets')
  assert.equal(afterRefresh[0].status, 'Completed')
  assert.deepEqual(afterRefresh[0].schedule, ['08:00 AM', '02:00 PM', '08:00 PM'])
  assert.deepEqual(afterRefresh[1].schedule, [])

  replaceDemoMedicines('dana@example.com', afterRefresh.filter((medicine) => medicine.id !== edited.id))
  assert.equal(getDemoMedicines('dana@example.com').length, 1)
})

test('dose statuses persist separately from medicine definitions', () => {
  const { medicines } = saveDemoMedicines('dana@example.com', [
    { name: 'Paracetamol', strength: '500 mg', dosage: '1 tablet', frequency: '3 times a day', schedule: ['08:00 AM'] },
  ])
  const dose = { id: `${medicines[0].id}|2026-10-12|08:00 am`, medicineId: medicines[0].id, medicineName: medicines[0].name, dosage: medicines[0].dosage, date: '2026-10-12', time: '08:00 AM' }

  saveDemoDoseStatus('dana@example.com', dose)

  assert.equal(getDemoDoseHistory('dana@example.com')[0].status, 'Taken')
  assert.equal(getDemoMedicines('dana@example.com')[0].status, 'Active')
  assert.equal(getDemoDoseHistory('another@example.com').length, 0)
})

test('profile edits stay on the signed-in account and email changes migrate its medicine data', async () => {
  const { account } = await addDemoAccount()
  createDemoSession(account)
  saveDemoMedicines('dana@example.com', [{ name: 'Cetirizine', strength: '10 mg', dosage: '1 tablet', frequency: 'Once a day', schedule: ['08:00 AM'] }])
  const update = updateDemoAccountProfile({
    email: 'dana@example.com',
    newEmail: 'dana.updated@example.com',
    fullName: 'Dana Updated',
    profile: { phone: '+1 555 123 4567', medicalInformation: { allergies: 'Not provided' } },
  })

  assert.equal(update.error, '')
  assert.equal(getDemoSessionUser()?.email, 'dana.updated@example.com')
  assert.equal(getDemoSessionUser()?.fullName, 'Dana Updated')
  assert.equal(getDemoSessionUser()?.profile.phone, '+1 555 123 4567')
  assert.equal(getDemoMedicines('dana.updated@example.com')[0].name, 'Cetirizine')
  assert.equal(getDemoMedicines('dana@example.com').length, 0)
})

test('profile email edits reject an email already used by another demo account', async () => {
  await addDemoAccount()
  await registerDemoAccount({ fullName: 'Another Demo', email: 'another@example.com', password: 'demo-pass-456' })
  const update = updateDemoAccountProfile({ email: 'dana@example.com', newEmail: 'another@example.com', fullName: 'Dana Example', profile: {} })

  assert.equal(update.account, null)
  assert.match(update.error, /already registered/i)
  assert.equal(findDemoAccount('dana@example.com')?.email, 'dana@example.com')
})
