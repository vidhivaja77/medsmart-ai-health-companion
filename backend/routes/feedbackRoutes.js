import { Router } from 'express'
import Feedback from '../models/Feedback.js'
import { authMiddleware } from '../middleware/authMiddleware.js'

const router = Router()
const categories = ['Feedback', 'Bug Report', 'Feature Request', 'General Question']

function optionalAuthentication(request, response, next) {
  if (!(request.get('Authorization') || '').trim()) return next()
  return authMiddleware(request, response, next)
}

router.post('/', optionalAuthentication, async (request, response) => {
  const body = request.body || {}
  const allowedFields = ['name', 'email', 'category', 'message']
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some((field) => !allowedFields.includes(field))) {
    return response.status(400).json({ message: 'Feedback contains an unsupported field.' })
  }

  const { name, email, category, message } = body
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
    return response.status(400).json({ message: 'Name is required and must be 120 characters or fewer.' })
  }
  if (typeof email !== 'string' || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return response.status(400).json({ message: 'Enter a valid email address.' })
  }
  if (!categories.includes(category)) return response.status(400).json({ message: 'Choose a valid feedback category.' })
  if (typeof message !== 'string' || !message.trim() || message.trim().length > 3000) {
    return response.status(400).json({ message: 'Message is required and must be 3000 characters or fewer.' })
  }

  try {
    const feedback = await Feedback.create({
      user: request.userId || null,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      category,
      message: message.trim(),
    })
    return response.status(201).json({
      message: 'Feedback saved successfully. It has not been emailed to a support team.',
      feedback: { id: feedback.id, category: feedback.category, createdAt: feedback.createdAt },
    })
  } catch (error) {
    if (error.name === 'ValidationError') return response.status(400).json({ message: error.message })
    console.error(`Saving feedback failed: ${error.message}`)
    return response.status(500).json({ message: 'Feedback could not be saved. Please try again.' })
  }
})

export default router
