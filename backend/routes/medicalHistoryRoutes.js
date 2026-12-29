import { Router } from 'express'
import mongoose from 'mongoose'
import MedicalRecord from '../models/MedicalRecord.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()
const editableFields = ['recordType', 'date', 'title', 'notes', 'medicines']
const recordTypes = ['prescription', 'visit', 'condition', 'note', 'other']

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function medicalRecordInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Provide a valid medical record.' }
  const input = {}
  editableFields.forEach((field) => {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  })

  if ((!partial || Object.hasOwn(input, 'title')) && (typeof input.title !== 'string' || !input.title.trim())) {
    return { error: 'Title is required.' }
  }
  if ((!partial || Object.hasOwn(input, 'date')) && !validDate(input.date)) {
    return { error: 'Date must be a valid date in YYYY-MM-DD format.' }
  }
  if (Object.hasOwn(input, 'recordType') && !recordTypes.includes(input.recordType)) {
    return { error: 'Record type is invalid.' }
  }
  if (Object.hasOwn(input, 'notes') && typeof input.notes !== 'string') return { error: 'Notes must be text.' }
  if (Object.hasOwn(input, 'medicines')) {
    if (!Array.isArray(input.medicines)) return { error: 'Medicines must be a list.' }
    const medicines = []
    for (const medicine of input.medicines) {
      if (!medicine || typeof medicine !== 'object' || typeof medicine.name !== 'string' || !medicine.name.trim()) {
        return { error: 'Each medicine must have a name.' }
      }
      if (['strength', 'dosage'].some((field) => Object.hasOwn(medicine, field) && typeof medicine[field] !== 'string')) {
        return { error: 'Medicine strength and dosage must be text.' }
      }
      medicines.push({
        name: medicine.name.trim(),
        strength: typeof medicine.strength === 'string' ? medicine.strength.trim() : '',
        dosage: typeof medicine.dosage === 'string' ? medicine.dosage.trim() : '',
      })
    }
    input.medicines = medicines
  }
  for (const field of ['title', 'date', 'notes']) {
    if (typeof input[field] === 'string') input[field] = input[field].trim()
  }
  return { input }
}

function presentRecord(record) {
  return {
    id: record.id,
    recordType: record.recordType,
    date: record.date,
    name: record.title,
    notes: record.notes,
    medicines: record.medicines.map((medicine) => ({
      name: medicine.name,
      strength: medicine.strength,
      dosage: medicine.dosage,
    })),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

router.use(authMiddleware)

router.get('/', async (request, response) => {
  try {
    const records = await MedicalRecord.find({ user: request.userId }).sort({ date: -1, createdAt: -1 })
    return response.status(200).json({ records: records.map(presentRecord) })
  } catch (error) {
    console.error(`Loading medical history failed: ${error.message}`)
    return response.status(500).json({ message: 'Medical history could not be loaded. Please try again.' })
  }
})

router.post('/', async (request, response) => {
  const { input, error } = medicalRecordInput(request.body)
  if (error) return response.status(400).json({ message: error })
  try {
    const record = await MedicalRecord.create({ ...input, user: request.userId })
    return response.status(201).json({ message: 'Medical record created successfully.', record: presentRecord(record) })
  } catch (cause) {
    if (cause.name === 'ValidationError' || cause.name === 'CastError') return response.status(400).json({ message: cause.message })
    console.error(`Creating medical history record failed: ${cause.message}`)
    return response.status(500).json({ message: 'Medical record could not be created. Please try again.' })
  }
})

router.put('/:id', async (request, response) => {
  const { input, error } = medicalRecordInput(request.body, { partial: true })
  if (error) return response.status(400).json({ message: error })
  if (!Object.keys(input).length) return response.status(400).json({ message: 'Provide at least one record field to update.' })
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Medical record not found.' })
  try {
    const record = await MedicalRecord.findOneAndUpdate(
      { _id: request.params.id, user: request.userId },
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    )
    if (!record) return response.status(404).json({ message: 'Medical record not found.' })
    return response.status(200).json({ message: 'Medical record updated successfully.', record: presentRecord(record) })
  } catch (cause) {
    if (cause.name === 'ValidationError' || cause.name === 'CastError') return response.status(400).json({ message: cause.message })
    console.error(`Updating medical history record failed: ${cause.message}`)
    return response.status(500).json({ message: 'Medical record could not be updated. Please try again.' })
  }
})

router.delete('/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Medical record not found.' })
  try {
    const record = await MedicalRecord.findOneAndDelete({ _id: request.params.id, user: request.userId })
    if (!record) return response.status(404).json({ message: 'Medical record not found.' })
    return response.status(200).json({ message: 'Medical record deleted successfully.' })
  } catch (error) {
    console.error(`Deleting medical history record failed: ${error.message}`)
    return response.status(500).json({ message: 'Medical record could not be deleted. Please try again.' })
  }
})

export default router
