import test from 'node:test'
import assert from 'node:assert/strict'
import { extractMedicineCandidates } from './prescriptionOcr.js'

function ocrPage(lines, confidence = 95) {
  return {
    confidence,
    text: lines.map((line) => line.text).join('\n'),
    blocks: [{ paragraphs: [{ lines: lines.map((line) => ({ confidence, ...line })) }] }],
  }
}

test('extracts clear printed medicine details and requires human review', () => {
  const results = extractMedicineCandidates(ocrPage([
    { text: 'Amoxicillin 500 mg 1 capsule twice a day for 5 days' },
  ]))

  assert.equal(results.length, 1)
  assert.equal(results[0].name, 'Amoxicillin')
  assert.equal(results[0].strength, '500 mg')
  assert.equal(results[0].dosage, '1 capsule')
  assert.equal(results[0].frequency, 'twice a day')
  assert.equal(results[0].duration, 'for 5 days')
  assert.equal(results[0].needsReview, true)
})

test('does not guess a medicine name from low-confidence OCR text', () => {
  const results = extractMedicineCandidates(ocrPage([
    { text: 'Amoxicillin 500 mg 1 capsule twice a day' },
  ], 55))

  assert.equal(results.length, 0)
})

test('ignores lines without recognizable medicine detail markers', () => {
  const results = extractMedicineCandidates(ocrPage([
    { text: 'Prescription for patient' },
    { text: 'Take with food' },
  ]))

  assert.deepEqual(results, [])
})
