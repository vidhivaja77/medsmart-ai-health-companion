import mongoose from 'mongoose'

const feedbackSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
    default: null,
  },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  category: {
    type: String,
    required: true,
    enum: ['Feedback', 'Bug Report', 'Feature Request', 'General Question'],
  },
  message: { type: String, required: true, trim: true, maxlength: 3000 },
}, { timestamps: true })

const Feedback = mongoose.model('Feedback', feedbackSchema)

export default Feedback
