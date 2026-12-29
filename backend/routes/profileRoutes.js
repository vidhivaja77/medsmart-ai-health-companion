import { Router } from 'express'
import User from '../models/User.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { saveUserPreferences } from '../services/userPreferences.js'

const router = Router()
const profileStringLimits = {
  phone: 30,
  address: 250,
  'emergencyContact.name': 120,
  'emergencyContact.relationship': 120,
  'emergencyContact.phone': 30,
  'medicalInformation.allergies': 1500,
  'medicalInformation.chronicConditions': 1500,
  'medicalInformation.currentMedications': 1500,
  'medicalInformation.notes': 1500,
}
const genderOptions = ['', 'Female', 'Male', 'Non-binary', 'Prefer not to say', 'Other']
const bloodGroupOptions = ['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Prefer not to say']
const themeOptions = ['light', 'dark']
const languageOptions = ['en']

function validDateOfBirth(value) {
  if (value === '') return true
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime())
    && date.toISOString().slice(0, 10) === value
    && date <= new Date(new Date().toISOString().slice(0, 10))
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function collectProfileFields(profile) {
  if (!isPlainObject(profile)) return { error: 'Profile details must be an object.' }
  const fields = {}
  const allowedTopLevel = ['phone', 'dateOfBirth', 'gender', 'bloodGroup', 'address', 'profilePhoto', 'emergencyContact', 'medicalInformation']
  if (Object.keys(profile).some((key) => !allowedTopLevel.includes(key))) return { error: 'Profile contains an unsupported field.' }

  for (const field of ['phone', 'address']) {
    if (!Object.hasOwn(profile, field)) continue
    if (typeof profile[field] !== 'string' || profile[field].length > profileStringLimits[field]) return { error: `${field} must be text within the allowed length.` }
    fields[field] = profile[field].trim()
  }
  if (Object.hasOwn(profile, 'dateOfBirth')) {
    if (!validDateOfBirth(profile.dateOfBirth)) return { error: 'Date of birth must be a valid date that is not in the future.' }
    fields.dateOfBirth = profile.dateOfBirth
  }
  if (Object.hasOwn(profile, 'gender')) {
    if (!genderOptions.includes(profile.gender)) return { error: 'Gender selection is invalid.' }
    fields.gender = profile.gender
  }
  if (Object.hasOwn(profile, 'bloodGroup')) {
    if (!bloodGroupOptions.includes(profile.bloodGroup)) return { error: 'Blood group selection is invalid.' }
    fields.bloodGroup = profile.bloodGroup
  }
  if (Object.hasOwn(profile, 'profilePhoto')) {
    const photo = profile.profilePhoto
    const validPhoto = photo === '' || (typeof photo === 'string'
      && photo.length <= 1_400_100
      && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))
    if (!validPhoto) return { error: 'Profile photo must be a JPG, PNG, or WebP image no larger than 1 MB.' }
    fields.profilePhoto = photo
  }

  for (const [group, allowedFields] of [
    ['emergencyContact', ['name', 'relationship', 'phone']],
    ['medicalInformation', ['allergies', 'chronicConditions', 'currentMedications', 'notes']],
  ]) {
    if (!Object.hasOwn(profile, group)) continue
    if (!isPlainObject(profile[group]) || Object.keys(profile[group]).some((key) => !allowedFields.includes(key))) {
      return { error: `${group} contains an unsupported field.` }
    }
    for (const field of allowedFields) {
      if (!Object.hasOwn(profile[group], field)) continue
      const path = `${group}.${field}`
      const value = profile[group][field]
      if (typeof value !== 'string' || value.length > profileStringLimits[path]) return { error: `${field} must be text within the allowed length.` }
      fields[path] = value.trim()
    }
  }
  for (const field of ['phone', 'emergencyContact.phone']) {
    const value = fields[field]
    if (value && value.replace(/\D/g, '').length < 7) return { error: `${field === 'phone' ? 'Phone number' : 'Emergency contact phone number'} must contain at least 7 digits.` }
  }
  if (Object.hasOwn(profile, 'emergencyContact')) {
    const emergencyName = fields['emergencyContact.name'] || ''
    const relationship = fields['emergencyContact.relationship'] || ''
    const emergencyPhone = fields['emergencyContact.phone'] || ''
    if (emergencyName && (!relationship || !emergencyPhone)) return { error: 'An emergency contact name requires a relationship and phone number.' }
  }
  return { fields }
}

function safeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profile: user.profile?.toObject ? user.profile.toObject() : user.profile || {},
    preferences: user.preferences?.toObject ? user.preferences.toObject() : user.preferences || {},
  }
}

export function collectPreferences(value) {
  if (!isPlainObject(value)) return { error: 'Preferences must be an object.' }
  if (Object.keys(value).some((key) => !['theme', 'language'].includes(key))) {
    return { error: 'Preferences contain an unsupported field.' }
  }
  const fields = {}
  if (Object.hasOwn(value, 'theme')) {
    if (!themeOptions.includes(value.theme)) return { error: 'Theme must be light or dark.' }
    fields.theme = value.theme
  }
  if (Object.hasOwn(value, 'language')) {
    if (!languageOptions.includes(value.language)) return { error: 'Language selection is invalid.' }
    fields.language = value.language
  }
  if (!Object.keys(fields).length) return { error: 'Provide at least one supported preference.' }
  return { fields }
}

router.get('/', authMiddleware, async (request, response) => {
  try {
    const user = await User.findById(request.userId).select('_id name email profile preferences')
    if (!user) return response.status(404).json({ message: 'User not found.' })
    return response.status(200).json({ user: safeUser(user) })
  } catch (error) {
    console.error(`Loading profile failed: ${error.message}`)
    return response.status(500).json({ message: 'Profile could not be loaded. Please try again.' })
  }
})

router.put('/', authMiddleware, async (request, response) => {
  const body = request.body || {}
  const allowedFields = ['name', 'profile']
  if (!isPlainObject(body) || Object.keys(body).some((key) => !allowedFields.includes(key))) {
    return response.status(400).json({ message: 'Profile update contains an unsupported field.' })
  }
  const update = {}
  if (Object.hasOwn(body, 'name')) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 120) {
      return response.status(400).json({ message: 'Name is required and must be 120 characters or fewer.' })
    }
    update.name = body.name.trim()
  }
  if (Object.hasOwn(body, 'profile')) {
    const { fields, error } = collectProfileFields(body.profile)
    if (error) return response.status(400).json({ message: error })
    Object.entries(fields).forEach(([path, value]) => { update[`profile.${path}`] = value })
  }
  if (!Object.keys(update).length) return response.status(400).json({ message: 'Provide a name or profile details to update.' })

  try {
    const user = await User.findByIdAndUpdate(
      request.userId,
      { $set: update },
      { returnDocument: 'after', runValidators: true, context: 'query' },
    ).select('_id name email profile preferences')
    if (!user) return response.status(404).json({ message: 'User not found.' })
    return response.status(200).json({ message: 'Profile updated successfully.', user: safeUser(user) })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') return response.status(400).json({ message: error.message })
    console.error(`Updating profile failed: ${error.message}`)
    return response.status(500).json({ message: 'Profile could not be updated. Please try again.' })
  }
})

router.put('/preferences', authMiddleware, async (request, response) => {
  const { fields, error } = collectPreferences(request.body || {})
  if (error) return response.status(400).json({ message: error })
  try {
    const user = await saveUserPreferences(User, request.userId, fields)
    if (!user) return response.status(404).json({ message: 'User not found.' })
    return response.status(200).json({ message: 'Preferences saved successfully.', user: safeUser(user) })
  } catch (cause) {
    if (cause.name === 'ValidationError' || cause.name === 'CastError') return response.status(400).json({ message: cause.message })
    console.error(`Saving preferences failed: ${cause.message}`)
    return response.status(500).json({ message: 'Preferences could not be saved. Please try again.' })
  }
})

export default router
