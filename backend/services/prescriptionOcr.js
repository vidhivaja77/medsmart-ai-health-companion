import { createRequire } from 'node:module'
import { createWorker } from 'tesseract.js'

const require = createRequire(import.meta.url)
const englishData = require('@tesseract.js-data/eng')
let workerPromise

const fieldNames = ['name', 'strength', 'dosage', 'frequency', 'duration']

function capture(text, patterns) {
  for (const pattern of patterns) {
    const match = pattern.exec(text)
    if (match) return match[0].trim()
  }
  return ''
}

function parseLine(line) {
  const text = String(line.text || '').replace(/\s+/g, ' ').trim()
  const confidence = Math.max(0, Math.min(100, Number(line.confidence) || 0))
  if (!text || confidence < 65) return null

  const strengthPattern = /\b\d+(?:\.\d+)?\s?(?:mcg|μg|µg|mg|g|ml|mL|iu|units?)(?:\s*\/\s*\d+(?:\.\d+)?\s?(?:ml|mL))?\b/i
  const dosagePattern = /\b(?:\d+(?:\.\d+)?|one|two|three)\s?(?:tablets?|tabs?|capsules?|caps?|ml|mL|drops?|puffs?)\b|\b\d+\s?[-–/]\s?\d+\s?[-–/]\s?\d+\b/i
  const frequencyPattern = /\b(?:every\s+\d+\s+hours?|once|twice|thrice|one|two|three)\s+(?:a|per)\s+day\b|\b\d+\s+times?\s+(?:daily|a day|per day)\b|\b(?:daily|nightly|weekly|once weekly|twice weekly)\b|\b(?:OD|BD|BID|TDS|TID|QID|Q\d+H)\b/i
  const durationPattern = /\b(?:for\s+|x\s*)?\d+\s*(?:days?|weeks?)\b/i

  const strength = capture(text, [strengthPattern])
  const dosage = capture(text, [dosagePattern])
  const frequency = capture(text, [frequencyPattern])
  const duration = capture(text, [durationPattern])
  if (!strength && !dosage && !frequency) return null

  const markers = [strengthPattern, dosagePattern, frequencyPattern, durationPattern]
    .map((pattern) => pattern.exec(text)?.index)
    .filter((index) => Number.isInteger(index))
  const firstDetail = markers.length ? Math.min(...markers) : text.length
  let name = text.slice(0, firstDetail)
    .replace(/^\s*(?:\d+[.)]?\s*)?(?:rx|tab(?:let)?|cap(?:sule)?|medicine|medication)\b[\s:.,-]*/i, '')
    .replace(/\b(?:take|dose)\s*:?\s*/i, '')
    .replace(/[|,:;–—-]+\s*$/, '')
    .trim()

  // OCR text is never treated as confirmed clinical data. Low-confidence values stay blank.
  if (confidence < 75) name = ''
  const recognized = {
    name,
    strength: confidence >= 65 ? strength : '',
    dosage: confidence >= 65 ? dosage : '',
    frequency: confidence >= 65 ? frequency : '',
    duration: confidence >= 65 ? duration : '',
    confidence: Math.round(confidence),
  }
  recognized.reviewFields = fieldNames.filter((field) => !recognized[field] || confidence < 90)
  recognized.needsReview = true
  return recognized
}

export function extractMedicineCandidates(page) {
  const lines = page.blocks?.flatMap((block) => block.paragraphs?.flatMap((paragraph) => paragraph.lines || []) || []) || []
  const candidates = lines.map(parseLine).filter(Boolean)
  const unique = new Map()
  for (const candidate of candidates) {
    const key = [candidate.name, candidate.strength, candidate.dosage, candidate.frequency, candidate.duration].join('|').toLowerCase()
    if (!unique.has(key)) unique.set(key, candidate)
  }
  return [...unique.values()].slice(0, 30)
}

async function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker('eng', 1, {
      langPath: englishData.langPath,
      gzip: true,
      logger: () => {},
    }).catch((error) => {
      workerPromise = undefined
      throw error
    })
  }
  return workerPromise
}

export async function readPrescriptionImage(imagePath) {
  const worker = await getWorker()
  const result = await worker.recognize(imagePath, {}, { blocks: true })
  const text = result.data.text?.trim() || ''
  if (!text || Number(result.data.confidence || 0) < 10) return { status: 'unreadable', results: [] }
  const results = extractMedicineCandidates(result.data)
  return { status: results.length ? 'needs_review' : 'no_medicines_found', results }
}
