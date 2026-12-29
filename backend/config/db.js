import process from 'node:process'
import mongoose from 'mongoose'

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI
  if (!mongoUri) {
    console.error('MongoDB connection failed: MONGODB_URI is not configured.')
    return false
  }

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
    console.log('MongoDB connected to the medsmart database.')
    return true
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`)
    return false
  }
}
