import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true, maxlength: 8000 },
}, { timestamps: true })

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  messages: { type: [messageSchema], default: [] },
}, { timestamps: true })

const AiConversation = mongoose.model('AiConversation', conversationSchema)

export default AiConversation
