import test from 'node:test'
import assert from 'node:assert/strict'
import { healthDataIntents, loadUserHealthContext } from './healthDataContext.js'

function modelFor(rowsByUser, calls) {
  return {
    async find(filter) {
      calls.push(filter)
      return rowsByUser[filter.user] || []
    },
  }
}

const medicines = {
  userA: [
    { id: 'aspirin-a', name: 'Aspirin', strength: '81 mg', dosage: '1 tablet', frequency: 'Daily', schedule: ['08:00 AM'], status: 'Active' },
    { id: 'metformin-a', name: 'Metformin', strength: '500 mg', dosage: '1 tablet', frequency: 'Twice daily', schedule: ['08:00 AM', '08:00 PM'], status: 'Active' },
  ],
  userB: [{ id: 'private-b', name: 'Private medicine', strength: '20 mg', dosage: '1 tablet', frequency: 'Daily', schedule: ['09:00 AM'], status: 'Active' }],
}

test('medicine data context is scoped to the verified user and selects a named medicine only', async () => {
  const calls = []
  const context = await loadUserHealthContext({ userId: 'userA', message: 'What strength is my Aspirin?', localDate: '2026-10-15' }, {
    MedicineModel: modelFor(medicines, calls),
    ReminderModel: modelFor({}, calls),
    MedicalRecordModel: modelFor({}, calls),
  })
  assert.deepEqual(calls, [{ user: 'userA' }])
  assert.deepEqual(context.medicines.map((item) => item.name), ['Aspirin'])
  assert.equal(JSON.stringify(context).includes('Private medicine'), false)
  assert.equal(context.medicines[0].strength, '81 mg')
})

test('today dose context applies shared schedule logic and includes only the user’s persisted status records', async () => {
  const calls = []
  const medicineRows = {
    userA: [{ id: 'aspirin-a', name: 'Aspirin', strength: '81 mg', dosage: '1 tablet', frequency: 'Daily', schedule: ['08:00 AM'], status: 'Active' }],
    userB: [{ id: 'private-b', name: 'Private medicine', strength: '20 mg', dosage: '1 tablet', frequency: 'Daily', schedule: ['09:00 AM'], status: 'Active' }],
  }
  const reminderRows = {
    userA: [{ _id: 'dose-a', medicine: 'aspirin-a', title: 'Aspirin 81 mg', dosage: '1 tablet', date: '2026-10-15', time: '08:00 AM', status: 'Taken' }],
    userB: [{ _id: 'dose-b', medicine: 'private-b', title: 'Private medicine', dosage: '1 tablet', date: '2026-10-15', time: '09:00 AM', status: 'Missed' }],
  }
  const context = await loadUserHealthContext({ userId: 'userA', message: 'What doses have I taken today?', localDate: '2026-10-15' }, {
    MedicineModel: modelFor(medicineRows, calls),
    ReminderModel: modelFor(reminderRows, calls),
    MedicalRecordModel: modelFor({}, calls),
  })
  assert.deepEqual(calls, [{ user: 'userA' }, { user: 'userA', date: '2026-10-15' }])
  assert.deepEqual(context.today.scheduledDoses.map((dose) => [dose.medicine, dose.status]), [['Aspirin 81 mg', 'Taken']])
  assert.equal(JSON.stringify(context).includes('Private medicine'), false)
})

test('medical history context filters question-relevant records and bounds note data', async () => {
  const calls = []
  const records = {
    userA: [
      { date: '2026-10-01', recordType: 'visit', title: 'Blood pressure follow-up', notes: 'BP follow-up note'.repeat(80), medicines: [] },
      { date: '2026-09-01', recordType: 'visit', title: 'Dental visit', notes: 'Routine dental cleaning', medicines: [] },
    ],
    userB: [{ date: '2026-10-02', recordType: 'condition', title: 'Private diabetes record', notes: 'Private', medicines: [] }],
  }
  const context = await loadUserHealthContext({ userId: 'userA', message: 'What do my records say about blood pressure?' }, {
    MedicineModel: modelFor({}, calls),
    ReminderModel: modelFor({}, calls),
    MedicalRecordModel: modelFor(records, calls),
  })
  assert.deepEqual(calls, [{ user: 'userA' }])
  assert.deepEqual(context.medicalHistory.map((record) => record.title), ['Blood pressure follow-up'])
  assert.equal(context.medicalHistory[0].notes.length, 500)
  assert.equal(JSON.stringify(context).includes('Private diabetes'), false)
})

test('missing data is reported in context and general questions do not fetch personal records', async () => {
  const calls = []
  const dependencies = {
    MedicineModel: modelFor({}, calls),
    ReminderModel: modelFor({}, calls),
    MedicalRecordModel: modelFor({}, calls),
  }
  const emptyMedicine = await loadUserHealthContext({ userId: 'userA', message: 'What medicines do I take?' }, dependencies)
  assert.deepEqual(emptyMedicine.medicines, [])
  assert.equal(emptyMedicine.medicineNote, 'No saved medicines were found.')

  const emptyHistory = await loadUserHealthContext({ userId: 'userA', message: 'Summarize my medical history' }, dependencies)
  assert.deepEqual(emptyHistory.medicalHistory, [])
  assert.equal(emptyHistory.medicalHistoryNote, 'No saved medical-history records were found.')

  calls.length = 0
  assert.deepEqual(healthDataIntents('What causes seasonal allergies?'), { medicines: false, doses: false, medicalHistory: false })
  await loadUserHealthContext({ userId: 'userA', message: 'What causes seasonal allergies?' }, dependencies)
  assert.deepEqual(calls, [])
})

test('only read queries are needed to build personal context', async () => {
  let calls = 0
  const readOnlyModel = {
    async find() { calls += 1; return [] },
  }
  await loadUserHealthContext({ userId: 'userA', message: 'Tell me my saved medicines' }, {
    MedicineModel: readOnlyModel,
    ReminderModel: readOnlyModel,
    MedicalRecordModel: readOnlyModel,
  })
  assert.equal(calls, 1)
  for (const method of ['create', 'findOneAndUpdate', 'findOneAndDelete', 'updateOne', 'deleteOne']) {
    assert.equal(Object.hasOwn(readOnlyModel, method), false)
  }
})
