import { Router } from 'express'
import mongoose from 'mongoose'
import Medicine from '../models/Medicine.js'
import Reminder from '../models/Reminder.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { findUserDoseRecords } from '../services/medicalReportRecords.js'

const router = Router()
const editableFields = ['medicineId', 'title', 'dosage', 'date', 'time', 'repeatSchedule', 'status']
const statuses = ['Scheduled', 'Taken', 'Missed']

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function validTime(value) {
  return typeof value === 'string' && /^(?:(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+)?(?:(?:0?[1-9]|1[0-2]):[0-5]\d\s?(?:AM|PM)|(?:[01]\d|2[0-3]):[0-5]\d)$/i.test(value.trim())
}

function reminderInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Provide a valid reminder.' }
  if (Object.keys(body).some((field) => !editableFields.includes(field))) return { error: 'Reminder contains an unsupported field.' }
  const input = {}
  editableFields.forEach((field) => {
    if (Object.hasOwn(body, field)) input[field] = body[field]
  })

  if (Object.hasOwn(input, 'medicineId')) {
    if (input.medicineId === null || input.medicineId === '') input.medicine = null
    else if (typeof input.medicineId !== 'string' || !mongoose.isValidObjectId(input.medicineId)) return { error: 'Medicine reference is invalid.' }
    else input.medicine = input.medicineId
    delete input.medicineId
  }
  for (const field of ['title', 'dosage']) {
    if ((!partial || Object.hasOwn(input, field)) && (typeof input[field] !== 'string' || !input[field].trim())) return { error: `${field[0].toUpperCase()}${field.slice(1)} is required.` }
    if (Object.hasOwn(input, field) && input[field].trim().length > 160) return { error: `${field} is too long.` }
    if (typeof input[field] === 'string') input[field] = input[field].trim()
  }
  if ((!partial || Object.hasOwn(input, 'date')) && !validDate(input.date)) return { error: 'Date must be a valid date in YYYY-MM-DD format.' }
  if ((!partial || Object.hasOwn(input, 'time')) && !validTime(input.time)) return { error: 'Time must use a valid time such as 08:30 AM.' }
  if (Object.hasOwn(input, 'repeatSchedule')) {
    if (!Array.isArray(input.repeatSchedule) || input.repeatSchedule.length > 7 || input.repeatSchedule.some((day) => typeof day !== 'string' || day.length > 20)) return { error: 'Repeat schedule must be a list of up to 7 day labels.' }
    input.repeatSchedule = input.repeatSchedule.map((day) => day.trim()).filter(Boolean)
  }
  if (Object.hasOwn(input, 'status') && !statuses.includes(input.status)) return { error: 'Status must be Scheduled, Taken, or Missed.' }
  return { input }
}

async function validateMedicineOwnership(medicineId, userId) {
  if (!Object.hasOwn(medicineId, 'medicine')) return true
  if (!medicineId.medicine) return true
  return Boolean(await Medicine.exists({ _id: medicineId.medicine, user: userId }))
}

function presentReminder(reminder) {
  return {
    id: reminder.id,
    medicineId: reminder.medicine ? String(reminder.medicine) : null,
    title: reminder.title,
    dosage: reminder.dosage,
    date: reminder.date,
    time: reminder.time,
    repeatSchedule: reminder.repeatSchedule,
    status: reminder.status,
    createdAt: reminder.createdAt,
    updatedAt: reminder.updatedAt,
  }
}

router.use(authMiddleware)

router.get('/', async (request, response) => {
  try {
    const reminders = await findUserDoseRecords(Reminder, request.userId)
    return response.status(200).json({ reminders: reminders.map(presentReminder) })
  } catch (error) {
    console.error(`Loading reminders failed: ${error.message}`)
    return response.status(500).json({ message: 'Reminders could not be loaded. Please try again.' })
  }
})

router.post('/', async (request, response) => {
  const { input, error } = reminderInput(request.body)
  if (error) return response.status(400).json({ message: error })
  try {
    if (!await validateMedicineOwnership(input, request.userId)) return response.status(400).json({ message: 'Selected medicine was not found.' })

    if (input.medicine) {
      const doseKey = { user: request.userId, medicine: input.medicine, date: input.date, time: input.time }
      const existed = await Reminder.exists(doseKey)
      try {
        const reminder = await Reminder.findOneAndUpdate(
          doseKey,
          { $set: input, $setOnInsert: { user: request.userId } },
          { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
        )
        return response.status(existed ? 200 : 201).json({
          message: existed ? 'Dose status updated successfully.' : 'Dose status saved successfully.',
          reminder: presentReminder(reminder),
        })
      } catch (cause) {
        // A parallel first save can win the unique dose index between the lookup and upsert.
        if (cause.code !== 11000) throw cause
        const reminder = await Reminder.findOneAndUpdate(
          doseKey,
          { $set: input },
          { returnDocument: 'after', runValidators: true },
        )
        if (!reminder) throw cause
        return response.status(200).json({ message: 'Dose status updated successfully.', reminder: presentReminder(reminder) })
      }
    }

    const reminder = await Reminder.create({ ...input, user: request.userId })
    return response.status(201).json({ message: 'Reminder saved successfully.', reminder: presentReminder(reminder) })
  } catch (cause) {
    if (cause.name === 'ValidationError' || cause.name === 'CastError') return response.status(400).json({ message: cause.message })
    console.error(`Creating reminder failed: ${cause.message}`)
    return response.status(500).json({ message: 'Reminder could not be saved. Please try again.' })
  }
})

router.put('/:id', async (request, response) => {
  const { input, error } = reminderInput(request.body, { partial: true })
  if (error) return response.status(400).json({ message: error })
  if (!Object.keys(input).length) return response.status(400).json({ message: 'Provide at least one reminder field to update.' })
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Reminder not found.' })
  try {
    if (!await validateMedicineOwnership(input, request.userId)) return response.status(400).json({ message: 'Selected medicine was not found.' })
    const reminder = await Reminder.findOneAndUpdate(
      { _id: request.params.id, user: request.userId },
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    )
    if (!reminder) return response.status(404).json({ message: 'Reminder not found.' })
    return response.status(200).json({ message: 'Reminder updated successfully.', reminder: presentReminder(reminder) })
  } catch (cause) {
    if (cause.name === 'ValidationError' || cause.name === 'CastError') return response.status(400).json({ message: cause.message })
    console.error(`Updating reminder failed: ${cause.message}`)
    return response.status(500).json({ message: 'Reminder could not be updated. Please try again.' })
  }
})

router.delete('/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Reminder not found.' })
  try {
    const reminder = await Reminder.findOneAndDelete({ _id: request.params.id, user: request.userId })
    if (!reminder) return response.status(404).json({ message: 'Reminder not found.' })
    return response.status(200).json({ message: 'Reminder deleted successfully.' })
  } catch (error) {
    console.error(`Deleting reminder failed: ${error.message}`)
    return response.status(500).json({ message: 'Reminder could not be deleted. Please try again.' })
  }
})

export default router
