import mongoose from 'mongoose'

const reminderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  dosage: { type: String, required: true, trim: true, maxlength: 120 },
  date: { type: String, required: true, trim: true },
  time: { type: String, required: true, trim: true, maxlength: 80 },
  repeatSchedule: { type: [String], default: [] },
  status: { type: String, enum: ['Scheduled', 'Taken', 'Missed'], default: 'Scheduled' },
}, { timestamps: true })

reminderSchema.index(
  { user: 1, medicine: 1, date: 1, time: 1 },
  { unique: true, partialFilterExpression: { medicine: { $type: 'objectId' } } },
)

const Reminder = mongoose.model('Reminder', reminderSchema)

export default Reminder
