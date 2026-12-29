import Medicine from '../models/Medicine.js'
import Reminder from '../models/Reminder.js'
import MedicalRecord from '../models/MedicalRecord.js'
import { reminderRecordsByDoseId, scheduledDoses } from '../../src/utils/reminderSchedule.js'

const medicineQuestion = /\b(medicines?|medications?|drugs?|dosages?|strengths?|prescriptions?|schedules?)\b/i
const doseQuestion = /\b(today|take|took|taken|missed|dose|doses|schedules?|scheduled|reminders?)\b/i
const recordQuestion = /\b(medical history|health history|medical records?|health records?|records?|conditions?|visits?|prescribed|diagnos(?:is|es)|test results?)\b|\bmy allergies\b/i
const broadRecordQuestion = /\b(history|all (?:my )?records?|my records|summari[sz]e.{0,30}records?)\b/i
const stopWords = new Set(['about', 'after', 'before', 'does', 'have', 'health', 'medical', 'medication', 'medicine', 'record', 'records', 'show', 'tell', 'what', 'when', 'where', 'which', 'with', 'from', 'that', 'this', 'were', 'your', 'mine', 'have', 'been', 'history', 'summarize', 'summarise', 'summary', 'conditions', 'visits', 'all'])

export function healthDataIntents(message) {
  return {
    medicines: medicineQuestion.test(message),
    doses: doseQuestion.test(message),
    medicalHistory: recordQuestion.test(message),
  }
}

function validDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function dateFromKey(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

function normalizeText(value) {
  return String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

async function findScoped(Model, filter, projection, { sort, limit } = {}) {
  let query = Model.find(filter)
  if (typeof query.select === 'function') query = query.select(projection)
  if (sort && typeof query.sort === 'function') query = query.sort(sort)
  if (limit && typeof query.limit === 'function') query = query.limit(limit)
  return query
}

function selectMedicines(records, message) {
  const normalizedQuestion = normalizeText(message)
  const matching = records.filter((medicine) => {
    const name = normalizeText(medicine.name)
    return name && normalizedQuestion.includes(name)
  })
  if (matching.length) return { records: matching, truncated: false }
  return { records, truncated: records.length >= 100 }
}

function selectMedicalRecords(records, message) {
  const words = normalizeText(message).split(/\s+/).filter((word) => word.length > 3 && !stopWords.has(word))
  if (!words.length || (broadRecordQuestion.test(message) && words.every((word) => stopWords.has(word)))) return records.slice(0, 5)
  const matching = records.filter((record) => {
    const content = normalizeText([record.title, record.recordType, record.notes, ...(record.medicines || []).map((item) => item.name)].join(' '))
    return words.some((word) => content.includes(word))
  })
  return matching.slice(0, 5)
}

function presentMedicine(medicine) {
  return {
    name: medicine.name,
    strength: medicine.strength || '',
    dosage: medicine.dosage,
    frequency: medicine.frequency,
    schedule: Array.isArray(medicine.schedule) ? medicine.schedule : [],
    startDate: medicine.startDate || '',
    endDate: medicine.endDate || '',
    status: medicine.status || 'Active',
  }
}

function presentDose(dose, status) {
  return {
    medicine: `${dose.medicineName}${dose.strength ? ` ${dose.strength}` : ''}`,
    dosage: dose.dosage,
    time: dose.time,
    status: status || 'No status recorded',
  }
}

function todayDoseContext(medicines, reminderDocuments, localDate) {
  const reminders = reminderDocuments.map((record) => ({
    id: String(record._id || record.id || ''),
    medicineId: record.medicine ? String(record.medicine) : record.medicineId,
    title: record.title,
    dosage: record.dosage,
    date: record.date,
    time: record.time,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }))
  const reminderByDoseId = reminderRecordsByDoseId(reminders)
  const doses = scheduledDoses(medicines, dateFromKey(localDate))
  const matchedIds = new Set()
  const scheduled = doses.map((dose) => {
    const record = reminderByDoseId.get(dose.id)
    if (record) matchedIds.add(record.id)
    return presentDose(dose, record?.status)
  })
  const statusRecords = reminders.filter((record) => ['Taken', 'Missed'].includes(record.status) && !matchedIds.has(record.id))
    .map((record) => ({
      medicine: record.title || 'Saved dose record',
      dosage: record.dosage || '',
      time: record.time,
      status: record.status,
      note: 'Persisted status record not matched to an active current schedule.',
    }))
  return { date: localDate, scheduledDoses: scheduled, otherPersistedStatuses: statusRecords }
}

export async function loadUserHealthContext({ userId, message, localDate }, {
  MedicineModel = Medicine,
  ReminderModel = Reminder,
  MedicalRecordModel = MedicalRecord,
} = {}) {
  const intents = healthDataIntents(message)
  const date = validDateKey(localDate) ? localDate : (() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })()

  const [medicineDocuments, reminderDocuments, medicalRecordDocuments] = await Promise.all([
    intents.medicines || intents.doses
      ? findScoped(MedicineModel, { user: userId }, 'name strength dosage frequency schedule startDate endDate status', { limit: 100 })
      : [],
    intents.doses
      ? findScoped(ReminderModel, { user: userId, date }, 'medicine title dosage date time status createdAt updatedAt', { limit: 200 })
      : [],
    intents.medicalHistory
      ? findScoped(MedicalRecordModel, { user: userId }, 'recordType date title notes medicines', { sort: { date: -1, createdAt: -1 }, limit: 10 })
      : [],
  ])

  const context = { requested: intents }
  if (intents.medicines) {
    const selected = selectMedicines(medicineDocuments, message)
    context.medicines = selected.records.map(presentMedicine)
    if (selected.truncated) context.medicinesTruncated = true
    if (!selected.records.length && medicineDocuments.length) context.medicineNote = 'No matching saved medicine was found.'
    if (!medicineDocuments.length) context.medicineNote = 'No saved medicines were found.'
  }
  if (intents.doses) context.today = todayDoseContext(medicineDocuments, reminderDocuments, date)
  if (intents.medicalHistory) {
    const selectedRecords = selectMedicalRecords(medicalRecordDocuments, message)
    context.medicalHistory = selectedRecords.map((record) => ({
      date: record.date,
      type: record.recordType,
      title: record.title,
      notes: String(record.notes || '').slice(0, 500),
      medicines: (record.medicines || []).slice(0, 5).map((item) => ({ name: item.name, strength: item.strength || '', dosage: item.dosage || '' })),
    }))
    if (!selectedRecords.length && medicalRecordDocuments.length) context.medicalHistoryNote = 'No matching item was found among the 10 most recent saved records.'
    else if (!selectedRecords.length) context.medicalHistoryNote = 'No saved medical-history records were found.'
    if (medicalRecordDocuments.length > selectedRecords.length && selectedRecords.length === 5) context.medicalHistoryTruncated = true
  }
  return context
}
