const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function localDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function parseDateKey(value) {
  if (!value) return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : false
}

function parseSchedule(value) {
  if (typeof value !== 'string') return null
  const entry = value.trim()
  const weekdayMatch = entry.match(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+/i)
  const weekday = weekdayMatch ? weekdays.find((day) => day.toLowerCase() === weekdayMatch[1].toLowerCase()) : null
  const time = entry.replace(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+/i, '').trim()
  const twelveHour = time.match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i)
  if (twelveHour) {
    let hour = Number(twelveHour[1]) % 12
    if (twelveHour[3].toUpperCase() === 'PM') hour += 12
    return { hour, minute: Number(twelveHour[2]), weekday, time }
  }
  const twentyFourHour = time.match(/^([01]\d|2[0-3]):([0-5]\d)$/)
  if (twentyFourHour) return { hour: Number(twentyFourHour[1]), minute: Number(twentyFourHour[2]), weekday, time }
  return null
}

function active(medicine) {
  return String(medicine.status || 'Active').trim().toLowerCase() !== 'completed'
}

function entriesFor(medicine) {
  if (Array.isArray(medicine.schedule)) return medicine.schedule
  return typeof medicine.schedule === 'string' && medicine.schedule.trim() ? [medicine.schedule] : []
}

function makeDose(medicine, schedule, date) {
  const dateKey = localDateKey(date)
  const startDate = parseDateKey(medicine.startDate)
  const endDate = parseDateKey(medicine.endDate)
  if (startDate === false || endDate === false || (startDate && dateKey < startDate) || (endDate && dateKey > endDate)) return null
  const parsed = parseSchedule(schedule)
  if (!parsed || (parsed.weekday && weekdays[date.getDay()] !== parsed.weekday)) return null
  const frequency = String(medicine.frequency || '').trim().toLowerCase()
  if (/week/i.test(frequency) && !parsed.weekday) return null
  if (/(\bprn\b|as needed|when needed)/i.test(frequency)) return null

  const dueAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), parsed.hour, parsed.minute)
  const clockKey = `${String(parsed.hour).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')}`
  return {
    id: `${medicine.id}|${dateKey}|${clockKey}`,
    medicineId: medicine.id,
    medicineName: medicine.name,
    strength: medicine.strength,
    dosage: medicine.dosage,
    date: dateKey,
    time: schedule,
    dueAt,
  }
}

export function scheduledDoses(medicines, date) {
  const doses = new Map()
  ;(medicines || []).filter(active).forEach((medicine) => {
    entriesFor(medicine).forEach((entry) => {
      const dose = makeDose(medicine, String(entry), date)
      if (dose) doses.set(dose.id, dose)
    })
  })
  return [...doses.values()].sort((a, b) => a.dueAt - b.dueAt)
}

export function upcomingDoses(medicines, now = new Date(), days = 30) {
  const doses = []
  for (let offset = 0; offset <= days; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    scheduledDoses(medicines, date).forEach((dose) => {
      if (dose.dueAt > now) doses.push(dose)
    })
  }
  return doses.sort((a, b) => a.dueAt - b.dueAt)
}

function upcomingScheduleHorizon(medicines, now) {
  const today = localDateKey(now)
  const todayUtc = Date.parse(`${today}T00:00:00.000Z`)
  return (medicines || []).filter(active).reduce((horizon, medicine) => {
    return ['startDate', 'endDate'].reduce((current, field) => {
      const dateKey = parseDateKey(medicine[field])
      if (!dateKey || dateKey <= today) return current
      const daysUntil = Math.ceil((Date.parse(`${dateKey}T00:00:00.000Z`) - todayUtc) / 86400000)
      return Math.max(current, daysUntil)
    }, horizon)
  }, 30)
}

export function reminderRecordsByDoseId(records = []) {
  const byLatestUpdate = (Array.isArray(records) ? records : []).slice().sort((a, b) =>
    new Date(a.updatedAt || a.createdAt || 0) - new Date(b.updatedAt || b.createdAt || 0),
  )
  const mapped = new Map()
  byLatestUpdate.forEach((entry) => {
    const parsed = parseSchedule(entry.time)
    if (!entry.medicineId || !parseDateKey(entry.date) || !parsed) return
    const clockKey = `${String(parsed.hour).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')}`
    mapped.set(`${entry.medicineId}|${entry.date}|${clockKey}`, entry)
  })
  return mapped
}

export function weeklyDoseAdherence(records = [], now = new Date()) {
  const daysSinceMonday = (now.getDay() + 6) % 7
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday)
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 6)
  const start = localDateKey(weekStart)
  const end = localDateKey(weekEnd)
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index)
    return { date: localDateKey(date), label: weekdays[date.getDay()].slice(0, 3), taken: 0, missed: 0 }
  })
  const daysByDate = new Map(days.map((day) => [day.date, day]))
  const finalized = (Array.isArray(records) ? records : []).filter((record) =>
    parseDateKey(record.date) && ['Taken', 'Missed'].includes(record.status) && record.date >= start && record.date <= end,
  )
  finalized.forEach((record) => { daysByDate.get(record.date)[record.status.toLowerCase()] += 1 })
  const taken = days.reduce((sum, day) => sum + day.taken, 0)
  const missed = days.reduce((sum, day) => sum + day.missed, 0)
  const denominator = taken + missed
  return { available: denominator > 0, taken, missed, denominator, percentage: denominator ? Math.round((taken / denominator) * 100) : null, start, end, days }
}

export function dashboardRecordCounts(medicines = [], medicalRecords = []) {
  const savedMedicines = Array.isArray(medicines) ? medicines : []
  return {
    totalMedicines: savedMedicines.length,
    activeMedicines: savedMedicines.filter((medicine) => String(medicine.status || 'Active').trim().toLowerCase() === 'active').length,
    medicalRecords: Array.isArray(medicalRecords) ? medicalRecords.length : 0,
  }
}

export function recentDoseActivity(records = [], limit = 5) {
  return (Array.isArray(records) ? records : [])
    .filter((record) => ['Taken', 'Missed'].includes(record.status))
    .slice()
    .sort((a, b) => new Date(b.updatedAt || b.createdAt || `${b.date}T00:00:00`).getTime() - new Date(a.updatedAt || a.createdAt || `${a.date}T00:00:00`).getTime())
    .slice(0, limit)
}

export function dashboardDoseData(medicines = [], reminders = [], now = new Date()) {
  const { todayDoses, upcoming: upcomingToday } = reminderScheduleData(medicines, reminders, now, 0)
  return { todayDoses, upcomingToday, nextDose: upcomingToday[0] || null }
}

export function reminderScheduleData(medicines = [], reminders = [], now = new Date(), upcomingDays = 30) {
  const recordsByDoseId = reminderRecordsByDoseId(reminders)
  const todayDoses = scheduledDoses(medicines, now).map((dose) => ({ ...dose, record: recordsByDoseId.get(dose.id) }))
  const scheduleHorizon = Math.max(upcomingDays, upcomingScheduleHorizon(medicines, now))
  const upcoming = upcomingDoses(medicines, now, scheduleHorizon)
    .map((dose) => ({ ...dose, record: recordsByDoseId.get(dose.id) }))
    .filter((dose) => !['Taken', 'Missed'].includes(dose.record?.status))
  const history = recentDoseActivity(reminders, Number.MAX_SAFE_INTEGER)
  return { todayDoses, upcoming, history }
}

export function medicineScheduleIssues(medicines) {
  let missing = 0
  let invalid = 0
  ;(medicines || []).filter(active).forEach((medicine) => {
    const entries = entriesFor(medicine)
    if (!entries.length) {
      missing += 1
      return
    }
    const frequency = String(medicine.frequency || '').trim().toLowerCase()
    const weeklyWithoutDay = /week/i.test(frequency)
    const usable = entries.some((entry) => {
      const parsed = parseSchedule(entry)
      const startDate = parseDateKey(medicine.startDate)
      const endDate = parseDateKey(medicine.endDate)
      return Boolean(parsed && !(weeklyWithoutDay && !parsed.weekday) && !/(\bprn\b|as needed|when needed)/i.test(frequency)
        && startDate !== false && endDate !== false
        && !(startDate && endDate && startDate > endDate))
    })
    if (!usable) invalid += 1
  })
  return { missing, invalid }
}
