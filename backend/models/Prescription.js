import mongoose from 'mongoose'

const extractedMedicineSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 160, default: '' },
  strength: { type: String, trim: true, maxlength: 80, default: '' },
  dosage: { type: String, trim: true, maxlength: 120, default: '' },
  frequency: { type: String, trim: true, maxlength: 120, default: '' },
  duration: { type: String, trim: true, maxlength: 80, default: '' },
  confidence: { type: Number, min: 0, max: 100, default: 0 },
  reviewFields: { type: [String], default: [] },
  needsReview: { type: Boolean, default: true },
}, { _id: false })

const prescriptionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  storageName: { type: String, required: true, select: false },
  originalName: { type: String, required: true, trim: true, maxlength: 180 },
  mimeType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'application/pdf'] },
  size: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  extractionStatus: { type: String, enum: ['not_configured', 'unsupported_pdf', 'needs_review', 'no_medicines_found', 'unreadable', 'error'], default: 'not_configured' },
  extractionResults: { type: [extractedMedicineSchema], default: [] },
}, { timestamps: true })

const Prescription = mongoose.model('Prescription', prescriptionSchema)

export default Prescription
