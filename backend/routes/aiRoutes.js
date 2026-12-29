import { Router } from 'express'
import mongoose from 'mongoose'
import AiConversation from '../models/AiConversation.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { generateHealthResponse } from '../services/aiHealthAssistant.js'
import { loadUserHealthContext } from '../services/healthDataContext.js'

const maxMessageLength = 4000

function presentConversation(conversation, { includeMessages = false } = {}) {
  return {
    id: conversation.id,
    title: conversation.title,
    updatedAt: conversation.updatedAt,
    ...(includeMessages ? {
      messages: conversation.messages.map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      })),
    } : {}),
  }
}

function validLocalDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function createAiRouter({
  conversationModel = AiConversation,
  contextLoader = loadUserHealthContext,
  responseGenerator = generateHealthResponse,
  authenticate = authMiddleware,
} = {}) {
  const router = Router()
  router.use(authenticate)

  router.post('/chat', async (request, response) => {
  const { message, conversationId } = request.body || {}
  if (typeof message !== 'string' || !message.trim() || message.trim().length > maxMessageLength) {
    return response.status(400).json({ message: `Enter a message of 1 to ${maxMessageLength} characters.` })
  }
  if (conversationId !== undefined && (typeof conversationId !== 'string' || !mongoose.isValidObjectId(conversationId))) {
    return response.status(400).json({ message: 'Conversation ID is invalid.' })
  }

  try {
    const conversation = conversationId
      ? await conversationModel.findOne({ _id: conversationId, user: request.userId })
      : null
    if (conversationId && !conversation) return response.status(404).json({ message: 'Conversation not found.' })

    const previousMessages = conversation?.messages || []
    const healthContext = await contextLoader({
      userId: request.userId,
      message: message.trim(),
      localDate: validLocalDate(request.body?.localDate) ? request.body.localDate : undefined,
    })
    const reply = await responseGenerator(message.trim(), previousMessages, { healthContext })
    const messages = [
      ...previousMessages,
      { role: 'user', content: message.trim() },
      { role: 'assistant', content: reply },
    ].slice(-40)

    const saved = conversation
      ? await conversationModel.findOneAndUpdate(
        { _id: conversation._id, user: request.userId },
        { $set: { messages } },
        { returnDocument: 'after', runValidators: true },
      )
      : await conversationModel.create({
        user: request.userId,
        title: message.trim().replace(/\s+/g, ' ').slice(0, 100),
        messages,
      })
    if (!saved) return response.status(404).json({ message: 'Conversation not found.' })

    return response.status(200).json({
      reply,
      conversationId: saved.id,
      conversation: presentConversation(saved, { includeMessages: true }),
    })
  } catch (error) {
    if (error.code === 'AI_NOT_CONFIGURED') return response.status(503).json({ message: error.message })
    if (error.code?.startsWith('AI_')) return response.status(502).json({ message: error.message })
    console.error(`AI chat request failed: ${error.message}`)
    return response.status(500).json({ message: 'The assistant could not save this conversation. Please try again.' })
  }
  })

  router.get('/conversations', async (request, response) => {
  try {
    const conversations = await conversationModel.find({ user: request.userId })
      .select('_id title updatedAt')
      .sort({ updatedAt: -1 })
      .limit(50)
    return response.status(200).json({ conversations: conversations.map((item) => presentConversation(item)) })
  } catch (error) {
    console.error(`Loading AI conversations failed: ${error.message}`)
    return response.status(500).json({ message: 'Conversations could not be loaded. Please try again.' })
  }
  })

  router.get('/conversations/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Conversation not found.' })
  try {
    const conversation = await conversationModel.findOne({ _id: request.params.id, user: request.userId })
    if (!conversation) return response.status(404).json({ message: 'Conversation not found.' })
    return response.status(200).json({ conversation: presentConversation(conversation, { includeMessages: true }) })
  } catch (error) {
    console.error(`Loading AI conversation failed: ${error.message}`)
    return response.status(500).json({ message: 'Conversation could not be loaded. Please try again.' })
  }
  })

  router.delete('/conversations/:id', async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.id)) return response.status(404).json({ message: 'Conversation not found.' })
  try {
    const conversation = await conversationModel.findOneAndDelete({ _id: request.params.id, user: request.userId })
    if (!conversation) return response.status(404).json({ message: 'Conversation not found.' })
    return response.status(200).json({ message: 'Conversation deleted.' })
  } catch (error) {
    console.error(`Deleting AI conversation failed: ${error.message}`)
    return response.status(500).json({ message: 'Conversation could not be deleted. Please try again.' })
  }
  })

  return router
}

const router = createAiRouter()
export default router
