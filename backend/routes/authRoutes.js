import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createHash, randomBytes } from 'node:crypto'
import process from 'node:process'
import nodemailer from 'nodemailer'
import User from '../models/User.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { changeUserPassword, PasswordChangeError } from '../services/passwordChange.js'

const router = Router()
const resetRequestMessage = 'If an account matches that email address, reset instructions may be sent. If no email arrives, try again later.'

function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function emailConfiguration() {
  const required = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM', 'FRONTEND_URL']
  const missing = required.filter((key) => !process.env[key]?.trim())
  if (missing.length) return { missing }
  try {
    const frontendUrl = new URL(process.env.FRONTEND_URL)
    if (!['http:', 'https:'].includes(frontendUrl.protocol)) return { missing: ['FRONTEND_URL'] }
    const port = Number(process.env.SMTP_PORT || 587)
    if (!Number.isInteger(port) || port < 1 || port > 65535) return { missing: ['SMTP_PORT'] }
    return { frontendUrl, port }
  } catch {
    return { missing: ['FRONTEND_URL'] }
  }
}

router.post('/forgot-password', async (request, response) => {
  const { email } = request.body || {}
  if (typeof email !== 'string' || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return response.status(400).json({ message: 'Enter a valid email address.' })
  }

  const configuration = emailConfiguration()
  if (configuration.missing) {
    return response.status(503).json({ message: 'Password reset email is not configured. Set the SMTP and frontend URL environment variables on the backend.' })
  }

  try {
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('_id name email')
    if (!user) return response.status(200).json({ message: resetRequestMessage })

    const resetToken = randomBytes(32).toString('base64url')
    const tokenHash = hashResetToken(resetToken)
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000)
    await User.updateOne({ _id: user._id }, { $set: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt } })

    const resetUrl = new URL('/forgot-password', configuration.frontendUrl)
    resetUrl.searchParams.set('token', resetToken)
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: configuration.port,
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: 'Reset your MedSmart password',
        text: `Hello ${user.name},\n\nUse this link within 30 minutes to reset your MedSmart password:\n${resetUrl.href}\n\nIf you did not request this, you can ignore this email.`,
      })
    } catch (error) {
      await User.updateOne({ _id: user._id, passwordResetTokenHash: tokenHash }, { $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } })
      console.error(`Sending password reset email failed: ${error.message}`)
      return response.status(200).json({ message: resetRequestMessage })
    }
    return response.status(200).json({ message: resetRequestMessage })
  } catch (error) {
    console.error(`Requesting password reset failed: ${error.message}`)
    return response.status(500).json({ message: 'Password reset could not be requested. Please try again later.' })
  }
})

router.post('/reset-password', async (request, response) => {
  const { token, newPassword } = request.body || {}
  if (typeof token !== 'string' || !token || typeof newPassword !== 'string' || !newPassword) {
    return response.status(400).json({ message: 'Reset token and new password are required.' })
  }
  if (newPassword.length < 8) return response.status(400).json({ message: 'Password must be at least 8 characters long.' })
  if (token.length > 200) return response.status(400).json({ message: 'Reset token is invalid or expired.' })

  try {
    const tokenHash = hashResetToken(token)
    const passwordHash = await bcrypt.hash(newPassword, 12)
    const user = await User.findOneAndUpdate(
      { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } },
      { $set: { password: passwordHash }, $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 } },
      { returnDocument: 'after', runValidators: true },
    ).select('_id')
    if (!user) return response.status(400).json({ message: 'Reset token is invalid or expired.' })
    return response.status(200).json({ message: 'Password updated successfully. You can now log in.' })
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') return response.status(400).json({ message: error.message })
    console.error(`Resetting password failed: ${error.message}`)
    return response.status(500).json({ message: 'Password could not be reset. Please try again later.' })
  }
})

router.put('/change-password', authMiddleware, async (request, response) => {
  const body = request.body || {}
  if (!body || typeof body !== 'object' || Array.isArray(body)
    || Object.keys(body).some((key) => !['currentPassword', 'newPassword'].includes(key))) {
    return response.status(400).json({ message: 'Provide only your current and new password.' })
  }
  try {
    await changeUserPassword(User, request.userId, body.currentPassword, body.newPassword)
    return response.status(200).json({ message: 'Password changed successfully.' })
  } catch (error) {
    if (error instanceof PasswordChangeError) {
      const status = error.code === 'not_found' ? 404 : 400
      return response.status(status).json({ message: error.message })
    }
    if (error.name === 'ValidationError' || error.name === 'CastError') return response.status(400).json({ message: error.message })
    console.error(`Changing password failed: ${error.message}`)
    return response.status(500).json({ message: 'Password could not be changed. Please try again.' })
  }
})

router.get('/me', authMiddleware, async (request, response) => {
  try {
    const user = await User.findById(request.userId).select('_id name email preferences')
    if (!user) return response.status(404).json({ message: 'User not found.' })

    return response.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        preferences: user.preferences?.toObject ? user.preferences.toObject() : user.preferences || {},
      },
    })
  } catch (error) {
    console.error(`Loading authenticated user failed: ${error.message}`)
    return response.status(500).json({ message: 'User details could not be loaded. Please try again.' })
  }
})

router.post('/login', async (request, response) => {
  const { email, password } = request.body || {}

  if (typeof email !== 'string' || !email.trim()
    || typeof password !== 'string' || !password) {
    return response.status(400).json({ message: 'Email and password are required.' })
  }

  const normalizedEmail = email.trim().toLowerCase()

  try {
    const user = await User.findOne({ email: normalizedEmail })
    const passwordMatches = user && await bcrypt.compare(password, user.password)
    if (!passwordMatches) {
      return response.status(401).json({ message: 'Invalid email or password.' })
    }

    if (!process.env.JWT_SECRET) {
      console.error('Login failed: JWT_SECRET is not configured.')
      return response.status(500).json({ message: 'Login is temporarily unavailable. Please try again later.' })
    }

    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '1h' })

    return response.status(200).json({
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        preferences: user.preferences?.toObject ? user.preferences.toObject() : user.preferences || {},
      },
    })
  } catch (error) {
    console.error(`Login failed: ${error.message}`)
    return response.status(500).json({ message: 'Login could not be completed. Please try again.' })
  }
})

router.post('/signup', async (request, response) => {
  const { name, email, password } = request.body || {}

  if (typeof name !== 'string' || !name.trim()
    || typeof email !== 'string' || !email.trim()
    || typeof password !== 'string' || !password) {
    return response.status(400).json({ message: 'Name, email, and password are required.' })
  }

  if (password.length < 8) {
    return response.status(400).json({ message: 'Password must be at least 8 characters long.' })
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return response.status(400).json({ message: 'Enter a valid email address.' })
  }

  try {
    const existingUser = await User.findOne({ email: normalizedEmail })
    if (existingUser) {
      return response.status(409).json({ message: 'An account with this email is already registered.' })
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: passwordHash,
    })

    if (!process.env.JWT_SECRET) {
      console.error('Signup failed: JWT_SECRET is not configured.')
      return response.status(500).json({ message: 'Signup is temporarily unavailable. Please try again later.' })
    }

    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '1h' })

    return response.status(201).json({
      message: 'Signup successful.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        preferences: user.preferences?.toObject ? user.preferences.toObject() : user.preferences || {},
      },
    })
  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({ message: 'An account with this email is already registered.' })
    }
    if (error.name === 'ValidationError') {
      return response.status(400).json({ message: error.message })
    }

    console.error(`Signup failed: ${error.message}`)
    return response.status(500).json({ message: 'Signup could not be completed. Please try again.' })
  }
})

export default router
