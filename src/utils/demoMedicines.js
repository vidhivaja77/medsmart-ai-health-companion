function storageKey(email) {
  return `medsmart_demo_medicines_v1:${encodeURIComponent(email.trim().toLowerCase())}`
}

export function normalizeDemoMedicine(medicine, index = 0) {
  return {
    ...medicine,
    id: medicine.id || `medicine-${medicine.savedAt || 'legacy'}-${index}-${String(medicine.name || 'medicine').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: String(medicine.name || '').trim(),
    strength: String(medicine.strength || '').trim(),
    dosage: String(medicine.dosage || '').trim(),
    frequency: String(medicine.frequency || 'Once a day').trim(),
    schedule: Array.isArray(medicine.schedule) ? medicine.schedule : [],
    status: medicine.status === 'Completed' ? 'Completed' : 'Active',
  }
}

export function getDemoMedicines(email) {
  if (!email) return []
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(email)) || '[]')
    return Array.isArray(value) ? value.map(normalizeDemoMedicine) : []
  } catch {
    return []
  }
}

export function replaceDemoMedicines(email, medicines) {
  if (!email) return []
  const normalized = medicines.map(normalizeDemoMedicine)
  localStorage.setItem(storageKey(email), JSON.stringify(normalized))
  return normalized
}

export function saveDemoMedicines(email, medicines) {
  const existing = getDemoMedicines(email)
  const known = new Set(existing.map((medicine) => `${medicine.name.toLowerCase()}|${medicine.strength.toLowerCase()}`))
  const added = []
  let duplicates = 0

  medicines.forEach((medicine, index) => {
    const normalized = normalizeDemoMedicine(medicine, index)
    const key = `${normalized.name.toLowerCase()}|${normalized.strength.toLowerCase()}`
    if (known.has(key)) {
      duplicates += 1
      return
    }
    known.add(key)
    added.push({ ...normalized, savedAt: new Date().toISOString() })
  })

  const saved = [...existing, ...added]
  replaceDemoMedicines(email, saved)
  return { medicines: saved, addedCount: added.length, duplicateCount: duplicates }
}

function historyStorageKey(email) {
  return `${storageKey(email)}:dose_history`
}

export function migrateDemoMedicineData(oldEmail, newEmail) {
  if (!oldEmail || !newEmail || oldEmail.trim().toLowerCase() === newEmail.trim().toLowerCase()) return
  const oldMedicineKey = storageKey(oldEmail)
  const newMedicineKey = storageKey(newEmail)
  const oldHistoryKey = historyStorageKey(oldEmail)
  const newHistoryKey = historyStorageKey(newEmail)
  const oldMedicines = getDemoMedicines(oldEmail)
  const newMedicines = getDemoMedicines(newEmail)
  const mergedMedicines = [...newMedicines]
  const knownMedicines = new Set(mergedMedicines.map((medicine) => `${medicine.name.toLowerCase()}|${medicine.strength.toLowerCase()}`))
  oldMedicines.forEach((medicine) => {
    const key = `${medicine.name.toLowerCase()}|${medicine.strength.toLowerCase()}`
    if (!knownMedicines.has(key)) {
      knownMedicines.add(key)
      mergedMedicines.push(medicine)
    }
  })
  const oldHistory = getDemoDoseHistory(oldEmail)
  const newHistory = getDemoDoseHistory(newEmail)
  const mergedHistory = [...newHistory]
  const knownHistory = new Set(mergedHistory.map((event) => event.id))
  oldHistory.forEach((event) => {
    if (!knownHistory.has(event.id)) {
      knownHistory.add(event.id)
      mergedHistory.push(event)
    }
  })
  if (oldMedicines.length || newMedicines.length) localStorage.setItem(newMedicineKey, JSON.stringify(mergedMedicines))
  if (oldHistory.length || newHistory.length) localStorage.setItem(newHistoryKey, JSON.stringify(mergedHistory))
  localStorage.removeItem(oldMedicineKey)
  localStorage.removeItem(oldHistoryKey)
}

export function getDemoDoseHistory(email) {
  if (!email) return []
  try {
    const value = JSON.parse(localStorage.getItem(historyStorageKey(email)) || '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export function saveDemoDoseStatus(email, dose, status = 'Taken') {
  if (!email || !dose?.id || !dose?.date || !dose?.time) return []
  const history = getDemoDoseHistory(email)
  const entry = {
    id: dose.id,
    medicineId: dose.medicineId,
    medicineName: dose.medicineName,
    dosage: dose.dosage,
    date: dose.date,
    time: dose.time,
    status,
    recordedAt: new Date().toISOString(),
  }
  const next = [...history.filter((item) => item.id !== dose.id), entry]
  localStorage.setItem(historyStorageKey(email), JSON.stringify(next))
  return next
}
