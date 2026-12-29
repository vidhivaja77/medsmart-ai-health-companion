import mongoose from 'mongoose'

const medicineSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  name: { type: String, required: true, trim: true },
  strength: { type: String, trim: true, default: '' },
  dosage: { type: String, required: true, trim: true },
  frequency: { type: String, required: true, trim: true },
  schedule: { type: [String], default: [] },
  instructions: { type: String, trim: true, default: '' },
  startDate: { type: String, trim: true, default: '' },
  endDate: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['Active', 'Completed'], default: 'Active' },
}, { timestamps: true })

const Medicine = mongoose.model('Medicine', medicineSchema)

export default Medicine
