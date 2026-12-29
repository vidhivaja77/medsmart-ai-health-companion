import test from 'node:test'
import assert from 'node:assert/strict'
import { doseHistoryReportRecord, filterReportRecords, prescriptionReportRecord } from './medicalHistoryReport.js'

test('prescription report rows show upload date and saved OCR suggestions', () => {
  const result = prescriptionReportRecord({
    id: 'rx1', originalName: 'clinic-note.png', createdAt: '2026-10-02T12:00:00.000Z',
    extractionStatus: 'needs_review', extractionResults: [{ name: 'Medicine A', strength: '10 mg' }],
  })
  assert.equal(result.name, 'clinic-note.png')
  assert.equal(result.date, new Date('2026-10-02T12:00:00.000Z').toLocaleDateString('en-CA'))
  assert.deepEqual(result.medicines, [{ name: 'Medicine A', strength: '10 mg' }])
})

test('report date range filters saved records inclusively and keeps undated records out', () => {
  const rows = [{ date: '2026-10-01' }, { date: '2026-10-15' }, { date: '2026-10-16' }, {}]
  assert.deepEqual(filterReportRecords(rows, { start: '2026-10-01', end: '2026-10-15' }), rows.slice(0, 2))
  assert.equal(filterReportRecords(rows, { start: null, end: '2026-10-15' }).length, 4)
})

test('dose history uses persisted reminder title and update time', () => {
  const event = doseHistoryReportRecord({ title: 'Medicine A', status: 'Taken', updatedAt: '2026-10-15T08:30:00Z' })
  assert.equal(event.medicineName, 'Medicine A')
  assert.equal(event.recordedAt, '2026-10-15T08:30:00Z')
})
