import { Router } from 'express'
import Medicine from '../models/Medicine.js'
import MedicalRecord from '../models/MedicalRecord.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()

function scheduledToday(medicine, now) {
  if (medicine.status !== 'Active') return 0
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  if (medicine.startDate && medicine.startDate > todayKey) return 0
  if (medicine.endDate && medicine.endDate < todayKey) return 0

  const weekdayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const todayName = weekdayNames[today.getDay()]
  return medicine.schedule.filter((entry) => {
    const value = entry.trim()
    const weekdayPrefix = value.match(/^(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+/i)
    if (weekdayPrefix && weekdayPrefix[1].toLowerCase() !== todayName) return false
    if (medicine.frequency.toLowerCase().includes('week') && !weekdayPrefix) return false
    if (!weekdayPrefix && !/(day|daily)/i.test(medicine.frequency)) return false
    const time = value.replace(/^(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+/i, '')
    const parsedTime = time.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i)
    if (!parsedTime) return false
    let hours = Number(parsedTime[1]) % 12
    if (parsedTime[3].toLowerCase() === 'pm') hours += 12
    const scheduledAt = new Date(today)
    scheduledAt.setHours(hours, Number(parsedTime[2]), 0, 0)
    return scheduledAt >= now
  }).length
}

router.get('/summary', authMiddleware, async (request, response) => {
  try {
    const [medicines, totalMedicineCount, medicalRecordCount] = await Promise.all([
      Medicine.find({ user: request.userId }).select('status schedule frequency startDate endDate'),
      Medicine.countDocuments({ user: request.userId }),
      MedicalRecord.countDocuments({ user: request.userId }),
    ])
    const now = new Date()
    return response.status(200).json({
      summary: {
        totalMedicineCount,
        activeMedicineCount: medicines.filter((medicine) => medicine.status === 'Active').length,
        upcomingDoseCount: medicines.reduce((count, medicine) => count + scheduledToday(medicine, now), 0),
        medicalRecordCount,
      },
    })
  } catch (error) {
    console.error(`Loading dashboard summary failed: ${error.message}`)
    return response.status(500).json({ message: 'Dashboard statistics could not be loaded. Please try again.' })
  }
})

export default router
