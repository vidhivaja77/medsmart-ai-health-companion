import { Router } from 'express'
import mongoose from 'mongoose'

const router = Router()

function getDatabaseStatus() {
  const state = mongoose.connection.readyState
  const statusByState = ['disconnected', 'connected', 'connecting', 'disconnecting']
  return statusByState[state] || 'unknown'
}

router.get('/', (_request, response) => {
  response.json({
    status: 'ok',
    message: 'MedSmart backend is running.',
    mongodb: {
      status: getDatabaseStatus(),
      database: mongoose.connection.name || 'medsmart',
    },
  })
})

export default router
