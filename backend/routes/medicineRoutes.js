import { Router } from 'express'
import mongoose from 'mongoose'
import Medicine from '../models/Medicine.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()
const editableFields = ['name', 'strength', 'dosage', 'frequency', 'schedule', 'instructions', 'startDate', 'endDate', 'status']

function medicineInput(body, { partial = false } = {}) {
  const input = {}
  editableFields.forEach((field) => {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  })

  for (const field of ['name', 'dosage', 'frequency']) {
    if ((!partial || Object.hasOwn(input, field)) && (typeof input[field] !== 'string' || !input[field].trim())) {
      return { error: `${field[0].toUpperCase()}${field.slice(1)} is required.` }
    }
  }
  if (Object.hasOwn(input, 'schedule') && (!Array.isArray(input.schedule) || input.schedule.some((item) => typeof item !== 'string'))) {
    return { error: 'Schedule must be a list of times.' }
  }
  if (Object.hasOwn(input, 'status') && !['Active', 'Completed'].includes(input.status)) {
    return { error: 'Status must be Active or Completed.' }
  }
  for (const field of ['strength', 'instructions', 'startDate', 'endDate']) {
    if (Object.hasOwn(input, field) && typeof input[field] !== 'string') return { error: `${field} must be text.` }
  }
  for (const field of ['name', 'strength', 'dosage', 'frequency', 'instructions', 'startDate', 'endDate']) {
    if (typeof input[field] === 'string') input[field] = input[field].trim()
  }
  if (Array.isArray(input.schedule)) input.schedule = input.schedule.map((item) => item.trim()).filter(Boolean)
  return { input }
}

function presentMedicine(medicine) {
  return {
    id: medicine.id,
    name: medicine.name,
    strength: medicine.strength,
    dosage: medicine.dosage,
    frequency: medicine.frequency,
    schedule: medicine.schedule,
    instructions: medicine.instructions,
    startDate: medicine.startDate,
    endDate: medicine.endDate,
    status: medicine.status,
    createdAt: medicine.createdAt,
    updatedAt: medicine.updatedAt,
  }
}

router.use(authMiddleware)

router.get('/', async (request, response) => {
  try {
    const medicines = await Medicine.find({ user: request.userId }).sort({ createdAt: -1 })
    return response.status(200).json({ medicines: medicines.map(presentMedicine) })
  } catch (error) {
    console.error(`Loading medicines failed: ${error.message}`)
    return response.status(500).json({ message: 'Medicines could not be loaded. Please try again.' })
  }
})

router.post('/', async (request, response) => {
  const { input, error } = medicineInput(request.body || {})
  if (error) return response.status(400).json({ message: error })

  try {
    const medicine = await Medicine.create({ ...input, user: request.userId })
    return response.status(201).json({ message: 'Medicine added successfully.', medicine: presentMedicine(medicine) })
  } catch (cause) {
    if (cause.name === 'ValidationError') return response.status(400).json({ message: cause.message })
    console.error(`Creating medicine failed: ${cause.message}`)
    return response.status(500).json({ message: 'Medicine could not be added. Please try again.' })
  }
})

router.put('/:id', async (request, response) => {
  const { input, error } = medicineInput(request.body || {}, { partial: true })
  if (error) return response.status(400).json({ message: error })
  if (!Object.keys(input).length) return response.status(400).json({ message: 'Provide at least one medicine field to update.' })
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Medicine not found.' })

  try {
    const medicine = await Medicine.findOneAndUpdate(
      { _id: request.params.id, user: request.userId },
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    )
    if (!medicine) return response.status(404).json({ message: 'Medicine not found.' })
    return response.status(200).json({ message: 'Medicine updated successfully.', medicine: presentMedicine(medicine) })
  } catch (cause) {
    if (cause.name === 'ValidationError' || cause.name === 'CastError') return response.status(400).json({ message: cause.message })
    console.error(`Updating medicine failed: ${cause.message}`)
    return response.status(500).json({ message: 'Medicine could not be updated. Please try again.' })
  }
})

router.delete('/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Medicine not found.' })
  try {
    const medicine = await Medicine.findOneAndDelete({ _id: request.params.id, user: request.userId })
    if (!medicine) return response.status(404).json({ message: 'Medicine not found.' })
    return response.status(200).json({ message: 'Medicine deleted successfully.' })
  } catch (error) {
    console.error(`Deleting medicine failed: ${error.message}`)
    return response.status(500).json({ message: 'Medicine could not be deleted. Please try again.' })
  }
})

export default router
