export function contactSubmissionsStorageKey(ownerEmail) {
  const normalizedOwner = String(ownerEmail || '').trim().toLowerCase()
  return `medsmart_contact_submissions_v1:${normalizedOwner ? encodeURIComponent(normalizedOwner) : 'guest'}`
}

export function saveContactSubmission({ name, email, category, message, ownerEmail }) {
  if (typeof localStorage === 'undefined') throw new Error('Browser storage is unavailable. Your message was not saved.')

  const key = contactSubmissionsStorageKey(ownerEmail)
  let submissions
  try {
    const stored = localStorage.getItem(key)
    submissions = stored ? JSON.parse(stored) : []
    if (!Array.isArray(submissions)) throw new Error('Invalid feedback storage.')
  } catch {
    throw new Error('Saved feedback could not be read, so your message was not changed.')
  }

  const record = {
    id: globalThis.crypto?.randomUUID?.() || `contact-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    category,
    message: message.trim(),
    submittedAt: new Date().toISOString(),
    submittedBy: ownerEmail
      ? { type: 'account', email: String(ownerEmail).trim().toLowerCase() }
      : { type: 'guest' },
  }

  try {
    localStorage.setItem(key, JSON.stringify([...submissions, record]))
  } catch {
    throw new Error('Your message could not be saved in this browser. Check available storage and try again.')
  }
  return record
}
