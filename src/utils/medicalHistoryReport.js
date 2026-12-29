export function filterReportRecords(records, period) {
  const source = Array.isArray(records) ? records : []
  if (!period?.start) return source
  return source.filter((record) => {
    const date = record.date || (record.createdAt ? localDateKey(new Date(record.createdAt)) : '')
    return date && date >= period.start && date <= period.end
  })
}

export function prescriptionReportRecord(prescription) {
  const createdAt = prescription.createdAt || null
  const date = createdAt ? localDateKey(new Date(createdAt)) : ''
  return {
    ...prescription,
    date,
    name: prescription.originalName || 'Uploaded prescription',
    notes: prescription.extractionStatus || 'No OCR result available',
    medicines: Array.isArray(prescription.extractionResults) ? prescription.extractionResults : [],
  }
}

function localDateKey(date) {
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function doseHistoryReportRecord(reminder) {
  return {
    ...reminder,
    medicineName: reminder.title,
    recordedAt: reminder.updatedAt || reminder.createdAt,
  }
}
