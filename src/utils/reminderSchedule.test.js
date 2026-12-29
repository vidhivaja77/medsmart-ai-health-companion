import test from 'node:test'
import assert from 'node:assert/strict'
import { dashboardDoseData, dashboardRecordCounts, medicineScheduleIssues, recentDoseActivity, reminderScheduleData, scheduledDoses, upcomingDoses, weeklyDoseAdherence } from './reminderSchedule.js'

const azithromycin = {
  id: 'medicine-azithromycin',
  name: 'Azithromycin',
  strength: '500 mg',
  dosage: '1 tablet',
  frequency: 'Once',
  schedule: ['04:30 PM'],
  startDate: '2026-10-15',
  endDate: '2026-10-15',
  status: 'Active',
}

test('includes a newly saved active medicine in Today on its inclusive start/end date', () => {
  const today = new Date(2026, 9, 15, 16, 29)
  const doses = scheduledDoses([azithromycin], today)
  assert.equal(doses.length, 1)
  assert.equal(doses[0].medicineName, 'Azithromycin')
  assert.equal(doses[0].date, '2026-10-15')
  assert.equal(doses[0].dueAt.getHours(), 16)
  assert.equal(doses[0].dueAt.getMinutes(), 30)
})

test('includes a valid same-day dose in Upcoming before its scheduled time', () => {
  const now = new Date(2026, 9, 15, 16, 29)
  const doses = upcomingDoses([azithromycin], now)
  assert.deepEqual(doses.map((dose) => dose.id), ['medicine-azithromycin|2026-10-15|16:30'])
})

test('includes future dates within medicine date bounds and excludes past dates', () => {
  const medicine = { ...azithromycin, endDate: '2026-10-16' }
  const doses = upcomingDoses([medicine], new Date(2026, 9, 15, 16, 31))
  assert.deepEqual(doses.map((dose) => dose.date), ['2026-10-16'])
})

test('Upcoming includes scheduled dates beyond 30 days when medicine date bounds require them', () => {
  const medicine = { ...azithromycin, startDate: '2026-12-20', endDate: '2026-12-21' }
  const { upcoming } = reminderScheduleData([medicine], [], new Date(2026, 9, 15, 16, 31))
  assert.deepEqual(upcoming.map((dose) => dose.date), ['2026-12-20', '2026-12-21'])
})

test('uses an explicit valid schedule without requiring a daily keyword in frequency', () => {
  assert.equal(scheduledDoses([azithromycin], new Date(2026, 9, 15, 12)).length, 1)
})

test('excludes incomplete weekly and invalid schedules without inventing times', () => {
  const invalid = [
    { ...azithromycin, frequency: 'Once a week' },
    { ...azithromycin, schedule: ['0:30 PM'] },
    { ...azithromycin, schedule: ['04:30 PM'], frequency: 'As needed' },
  ]
  assert.equal(scheduledDoses(invalid, new Date(2026, 9, 15, 12)).length, 0)
  assert.equal(medicineScheduleIssues(invalid).invalid, 3)
})

test('accepts 24-hour times and does not generate doses for completed medicines', () => {
  const medicine = { ...azithromycin, schedule: ['16:30'], status: 'completed' }
  assert.equal(scheduledDoses([medicine], new Date(2026, 9, 15, 12)).length, 0)
  assert.equal(scheduledDoses([{ ...medicine, status: 'active' }], new Date(2026, 9, 15, 12))[0].dueAt.getHours(), 16)
})

test('dashboard counts all saved medicines and only active medicines, with local schedule boundaries', () => {
  const now = new Date(2026, 9, 15, 16, 30)
  const medicines = [
    { ...azithromycin, id: 'due-now', schedule: ['04:30 PM'] },
    { ...azithromycin, id: 'later', schedule: ['05:00 PM'] },
    { ...azithromycin, id: 'completed', status: 'Completed', schedule: ['06:00 PM'] },
    { ...azithromycin, id: 'invalid', schedule: ['not a time'] },
  ]
  const { todayDoses, upcomingToday, nextDose } = dashboardDoseData(medicines, [], now)
  assert.deepEqual(dashboardRecordCounts(medicines, [{ id: 'record' }]), { totalMedicines: 4, activeMedicines: 3, medicalRecords: 1 })
  assert.deepEqual(todayDoses.map((dose) => dose.medicineId), ['due-now', 'later'])
  assert.deepEqual(upcomingToday.map((dose) => dose.medicineId), ['later'])
  assert.equal(nextDose.medicineId, 'later')
})

test('dashboard excludes persisted Taken and Missed doses from upcoming and preserves status on today rows', () => {
  const medicine = { ...azithromycin, schedule: ['05:00 PM'] }
  const reminders = [
    { medicineId: medicine.id, date: '2026-10-15', time: 'Thursday 05:00 PM', status: 'Missed' },
  ]
  const result = dashboardDoseData([medicine], reminders, new Date(2026, 9, 15, 16))
  assert.equal(result.todayDoses[0].record.status, 'Missed')
  assert.equal(result.upcomingToday.length, 0)
  assert.equal(result.nextDose, null)
})

test('weekly adherence uses persisted statuses for Monday through Sunday of the current local week', () => {
  const now = new Date(2026, 9, 14, 23, 45)
  const records = [
    { date: '2026-10-12', status: 'Taken' },
    { date: '2026-10-13', status: 'Missed' },
    { date: '2026-10-11', status: 'Taken' },
    { date: '2026-10-14', status: 'Scheduled' },
  ]
  const adherence = weeklyDoseAdherence(records, now)
  assert.deepEqual({ ...adherence, days: undefined }, {
    available: true, taken: 1, missed: 1, denominator: 2, percentage: 50, start: '2026-10-12', end: '2026-10-18', days: undefined,
  })
  assert.equal(adherence.days.length, 7)
  assert.equal(adherence.days[0].taken, 1)
  assert.deepEqual(adherence.days.map((day) => day.date), [
    '2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18',
  ])
  assert.equal(adherence.days[2].taken, 0)
  assert.equal(adherence.days[6].missed, 0)
  assert.equal(weeklyDoseAdherence([], now).available, false)
})

test('weekly adherence assigns Sunday to the week ending that day and starts a new week on Monday', () => {
  const records = [
    { date: '2026-10-18', status: 'Taken' },
    { date: '2026-10-19', status: 'Missed' },
  ]
  const sunday = weeklyDoseAdherence(records, new Date(2026, 9, 18, 23, 59))
  assert.equal(sunday.start, '2026-10-12')
  assert.equal(sunday.end, '2026-10-18')
  assert.equal(sunday.taken, 1)
  assert.equal(sunday.missed, 0)

  const monday = weeklyDoseAdherence(records, new Date(2026, 9, 19, 0, 1))
  assert.equal(monday.start, '2026-10-19')
  assert.equal(monday.end, '2026-10-25')
  assert.equal(monday.taken, 0)
  assert.equal(monday.missed, 1)
})

test('zero-dose and future days remain present in the current week data', () => {
  const adherence = weeklyDoseAdherence([{ date: '2026-10-14', status: 'Taken' }], new Date(2026, 9, 14, 9))
  assert.deepEqual(adherence.days.map((day) => day.label), ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  assert.deepEqual(adherence.days.slice(3).map(({ taken, missed }) => ({ taken, missed })), [
    { taken: 0, missed: 0 }, { taken: 0, missed: 0 }, { taken: 0, missed: 0 }, { taken: 0, missed: 0 },
  ])
})

test('recent activity includes only persisted dose status changes and sorts newest first', () => {
  const records = [
    { id: 'scheduled', status: 'Scheduled', updatedAt: '2026-10-15T12:00:00.000Z' },
    { id: 'old', status: 'Taken', updatedAt: '2026-10-10T12:00:00.000Z' },
    { id: 'new', status: 'Missed', updatedAt: '2026-10-14T12:00:00.000Z' },
  ]
  assert.deepEqual(recentDoseActivity(records).map((record) => record.id), ['new', 'old'])
})

test('dashboard returns clear empty schedule values when there are no valid schedules', () => {
  const result = dashboardDoseData([{ ...azithromycin, schedule: [] }], [], new Date(2026, 9, 15, 12))
  assert.deepEqual(result.todayDoses, [])
  assert.deepEqual(result.upcomingToday, [])
  assert.equal(result.nextDose, null)
})

test('reminders retain a Taken dose in Today and match persisted 12-hour status with equivalent 24-hour schedule time', () => {
  const medicine = { ...azithromycin, schedule: ['05:00 PM'] }
  const reminders = [{ medicineId: medicine.id, date: '2026-10-15', time: '17:00', status: 'Taken', updatedAt: '2026-10-15T12:00:00.000Z' }]
  const result = reminderScheduleData([medicine], reminders, new Date(2026, 9, 15, 16))
  assert.equal(result.todayDoses.length, 1)
  assert.equal(result.todayDoses[0].record.status, 'Taken')
  assert.equal(result.upcoming.length, 0)
  assert.equal(dashboardDoseData([medicine], reminders, new Date(2026, 9, 15, 16)).upcomingToday.length, 0)
})

test('Reminders Upcoming includes future scheduled doses but excludes statuses already Taken or Missed', () => {
  const medicine = { ...azithromycin, schedule: ['04:00 PM', '05:00 PM', '18:00'] }
  const reminders = [
    { medicineId: medicine.id, date: '2026-10-15', time: '04:00 PM', status: 'Taken' },
    { medicineId: medicine.id, date: '2026-10-15', time: '17:00', status: 'Missed' },
  ]
  const result = reminderScheduleData([medicine], reminders, new Date(2026, 9, 15, 15, 59))
  assert.deepEqual(result.upcoming.map((dose) => dose.id), [`${medicine.id}|2026-10-15|18:00`])
  assert.deepEqual(result.todayDoses.map((dose) => dose.record?.status), ['Taken', 'Missed', undefined])
})

test('schedule boundaries use local dates and include start/end dates only', () => {
  const medicine = { ...azithromycin, startDate: '2026-10-16', endDate: '2026-10-16', schedule: ['08:00 AM'] }
  assert.equal(scheduledDoses([medicine], new Date(2026, 9, 15, 23, 59)).length, 0)
  assert.equal(scheduledDoses([medicine], new Date(2026, 9, 16, 0, 1)).length, 1)
  assert.equal(scheduledDoses([medicine], new Date(2026, 9, 17, 0, 1)).length, 0)
})

test('empty persisted history produces unavailable adherence and an empty History list', () => {
  const now = new Date(2026, 9, 15, 12)
  const adherence = weeklyDoseAdherence([], now)
  assert.equal(adherence.available, false)
  assert.equal(adherence.days.length, 7)
  assert.deepEqual(adherence.days.map(({ taken, missed }) => ({ taken, missed })), Array.from({ length: 7 }, () => ({ taken: 0, missed: 0 })))
  assert.deepEqual(reminderScheduleData([azithromycin], [], now).history, [])
})
