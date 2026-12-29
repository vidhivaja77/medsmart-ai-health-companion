import 'dotenv/config'
import process from 'node:process'
import { createServer } from 'node:http'
import cors from 'cors'
import express from 'express'
import { connectDB } from './config/db.js'
import healthRoutes from './routes/healthRoutes.js'
import authRoutes from './routes/authRoutes.js'
import profileRoutes from './routes/profileRoutes.js'
import medicineRoutes from './routes/medicineRoutes.js'
import medicalHistoryRoutes from './routes/medicalHistoryRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import feedbackRoutes from './routes/feedbackRoutes.js'
import reminderRoutes from './routes/reminderRoutes.js'
import prescriptionRoutes from './routes/prescriptionRoutes.js'
import aiRoutes from './routes/aiRoutes.js'
import { createCorsOptions } from './config/corsOptions.js'
import { DEFAULT_BACKEND_PORT, FALLBACK_BACKEND_PORT } from '../shared/backendPorts.js'

const app = express()
const preferredPort = Number(process.env.PORT) || DEFAULT_BACKEND_PORT

app.use(cors(createCorsOptions()))
app.use(express.json({ limit: '2mb' }))
app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/profile', profileRoutes)
app.use('/api/medicines', medicineRoutes)
app.use('/api/medical-history', medicalHistoryRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/feedback', feedbackRoutes)
app.use('/api/reminders', reminderRoutes)
app.use('/api/prescriptions', prescriptionRoutes)
app.use('/api/ai', aiRoutes)

app.use((error, _request, response, _next) => {
  void _next
  console.error(`Express server error: ${error.message}`)
  response.status(500).json({ status: 'error', message: 'An unexpected server error occurred.' })
})

function listen(server, port) {
  return new Promise((resolve, reject) => {
    const onError = (error) => reject(error)
    server.once('error', onError)
    server.listen(port, () => {
      server.off('error', onError)
      resolve(server.address().port)
    })
  })
}

async function startServer() {
  const server = createServer(app)
  let actualPort

  try {
    actualPort = await listen(server, preferredPort)
  } catch (error) {
    if (error.code !== 'EADDRINUSE' || preferredPort !== DEFAULT_BACKEND_PORT) {
      console.error(`Unable to start the backend server on port ${preferredPort}: ${error.message}`)
      process.exitCode = 1
      return
    }

    console.warn(`Port ${preferredPort} is occupied. Trying port ${FALLBACK_BACKEND_PORT}.`)
    try {
      actualPort = await listen(server, FALLBACK_BACKEND_PORT)
    } catch (fallbackError) {
      console.error(`Unable to start the backend server on port ${FALLBACK_BACKEND_PORT}: ${fallbackError.message}`)
      process.exitCode = 1
      return
    }
  }

  server.on('error', (error) => {
    console.error(`Backend server error: ${error.message}`)
    process.exitCode = 1
  })
  console.log(`MedSmart backend listening on http://localhost:${actualPort}`)
  void connectDB()

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => process.exit(0))
    })
  }
}

void startServer()
