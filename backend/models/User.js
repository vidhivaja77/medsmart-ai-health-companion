import mongoose from 'mongoose'

const emergencyContactSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 120, default: '' },
  relationship: { type: String, trim: true, maxlength: 120, default: '' },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
}, { _id: false })

const medicalInformationSchema = new mongoose.Schema({
  allergies: { type: String, trim: true, maxlength: 1500, default: '' },
  chronicConditions: { type: String, trim: true, maxlength: 1500, default: '' },
  currentMedications: { type: String, trim: true, maxlength: 1500, default: '' },
  notes: { type: String, trim: true, maxlength: 1500, default: '' },
}, { _id: false })

const profileSchema = new mongoose.Schema({
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  dateOfBirth: { type: String, trim: true, maxlength: 10, default: '' },
  gender: { type: String, enum: ['', 'Female', 'Male', 'Non-binary', 'Prefer not to say', 'Other'], default: '' },
  bloodGroup: { type: String, enum: ['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Prefer not to say'], default: '' },
  address: { type: String, trim: true, maxlength: 250, default: '' },
  profilePhoto: { type: String, maxlength: 1_400_100, default: '' },
  emergencyContact: { type: emergencyContactSchema, default: () => ({}) },
  medicalInformation: { type: medicalInformationSchema, default: () => ({}) },
}, { _id: false })

const preferencesSchema = new mongoose.Schema({
  theme: { type: String, enum: ['light', 'dark'], default: 'light' },
  language: { type: String, enum: ['en'], default: 'en' },
}, { _id: false })

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 8,
  },
  passwordResetTokenHash: { type: String, select: false, index: true },
  passwordResetExpiresAt: { type: Date, select: false },
  profile: { type: profileSchema, default: () => ({}) },
  preferences: { type: preferencesSchema, default: () => ({}) },
}, {
  timestamps: true,
})

const User = mongoose.model('User', userSchema)

export default User
