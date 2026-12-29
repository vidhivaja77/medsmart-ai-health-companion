import mongoose from 'mongoose'

const medicalRecordMedicineSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  strength: { type: String, trim: true, default: '' },
  dosage: { type: String, trim: true, default: '' },
}, { _id: false })

const medicalRecordSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  recordType: {
    type: String,
    enum: ['prescription', 'visit', 'condition', 'note', 'other'],
    default: 'prescription',
  },
  date: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  notes: { type: String, trim: true, default: '' },
  medicines: { type: [medicalRecordMedicineSchema], default: [] },
}, { timestamps: true })

const MedicalRecord = mongoose.model('MedicalRecord', medicalRecordSchema)

export default MedicalRecord
