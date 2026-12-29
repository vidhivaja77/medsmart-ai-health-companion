import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, LockKeyhole, Mail } from 'lucide-react'
import doctorHero from '../assets/doctor-hero.png'
import { MedSmartLogo } from './Login.jsx'
import { submitAuthRequest } from '../services/authService.js'
import './ForgotPassword.css'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function ForgotPassword() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const resetToken = searchParams.get('token') || ''
  const isResetMode = Boolean(resetToken)
  const [email, setEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [touched, setTouched] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const trimmedEmail = email.trim()
  const emailError = !trimmedEmail
    ? 'Enter your registered email address.'
    : !emailPattern.test(trimmedEmail)
      ? 'Enter a valid email address.'
      : ''
  const passwordError = newPassword.length < 8 ? 'Use at least 8 characters for your new password.' : ''
  const confirmError = !confirmPassword ? 'Confirm your new password.' : confirmPassword !== newPassword ? 'Passwords do not match.' : ''

  async function handleSubmit(event) {
    event.preventDefault()
    setTouched(true)
    setFeedback(null)
    if (submitting) return
    if (isResetMode ? (passwordError || confirmPassword !== newPassword) : emailError) return

    setSubmitting(true)
    try {
      if (isResetMode) {
        const result = await submitAuthRequest('/api/auth/reset-password', { token: resetToken, newPassword })
        navigate('/login', { replace: true, state: { message: result.message || 'Password updated successfully. You can now log in.' } })
      } else {
        const result = await submitAuthRequest('/api/auth/forgot-password', { email: trimmedEmail })
        setFeedback({ type: 'success', text: result.message || 'If an account matches that email address, password reset instructions will be sent.' })
      }
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'The password recovery request could not be completed. Please try again.' })
    } finally {
      setSubmitting(false)
    }
  }

  function update(setter) {
    return (event) => {
      setter(event.target.value)
      setFeedback(null)
    }
  }

  return <main className="forgot-page">
    <aside className="forgot-brand-panel">
      <MedSmartLogo className="forgot-brand-logo" />
      <div className="forgot-brand-copy">
        <h1>Your Health<br /><span>Companion</span></h1>
        <p>Manage your medicines, set reminders, scan prescriptions and stay healthier every day.</p>
      </div>
      <div className="forgot-illustration" aria-hidden="true">
        <div className="forgot-illustration-orbit" />
        <span className="forgot-float forgot-calendar">✓</span>
        <span className="forgot-float forgot-pill">✚</span>
        <span className="forgot-float forgot-bell">♡</span>
        <img src={doctorHero} alt="" />
      </div>
    </aside>
    <section className="forgot-form-panel" aria-labelledby="forgot-title">
      <div className="forgot-card">
        <span className="forgot-lock-icon"><LockKeyhole size={49} strokeWidth={2.1} /></span>
        <h2 id="forgot-title">{isResetMode ? 'Reset Password' : 'Forgot Password?'}</h2>
        <p className="forgot-description">{isResetMode ? 'Choose a new password for your MedSmart account.' : "No worries! Enter your email address and we'll send you a link to reset your password."}</p>
        <form className="forgot-form" onSubmit={handleSubmit} noValidate>
          {isResetMode ? <>
            <label htmlFor="new-password">New Password</label>
            <div className="forgot-input-wrap">
              <LockKeyhole size={22} aria-hidden="true" />
              <input id="new-password" name="newPassword" type="password" autoComplete="new-password" placeholder="Enter a new password" value={newPassword} aria-invalid={Boolean(touched && passwordError)} aria-describedby={touched && passwordError ? 'new-password-error' : undefined} onBlur={() => setTouched(true)} onChange={update(setNewPassword)} />
            </div>
            {touched && passwordError && <p className="forgot-field-error" id="new-password-error" role="alert">{passwordError}</p>}
            <label htmlFor="confirm-password">Confirm Password</label>
            <div className="forgot-input-wrap">
              <LockKeyhole size={22} aria-hidden="true" />
              <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" placeholder="Confirm your new password" value={confirmPassword} aria-invalid={Boolean(touched && confirmError)} aria-describedby={touched && confirmError ? 'confirm-password-error' : undefined} onBlur={() => setTouched(true)} onChange={update(setConfirmPassword)} />
            </div>
            {touched && confirmError && <p className="forgot-field-error" id="confirm-password-error" role="alert">{confirmError}</p>}
          </> : <>
            <label htmlFor="recovery-email">Email Address</label>
            <div className="forgot-input-wrap">
              <Mail size={22} aria-hidden="true" />
              <input id="recovery-email" name="email" type="email" autoComplete="email" placeholder="Enter your registered email" value={email} aria-invalid={Boolean(touched && emailError)} aria-describedby={touched && emailError ? 'recovery-email-error' : undefined} onBlur={() => setTouched(true)} onChange={update(setEmail)} />
            </div>
            {touched && emailError && <p className="forgot-field-error" id="recovery-email-error" role="alert">{emailError}</p>}
          </>}
          <button className="forgot-submit" type="submit" disabled={submitting}>{submitting ? <><span className="forgot-spinner" /> {isResetMode ? 'Updating…' : 'Sending…'}</> : <>{isResetMode ? 'Reset Password' : 'Send Reset Link'} <ArrowRight size={21} /></>}</button>
        </form>
        {feedback && <p className={`forgot-feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</p>}
        <div className="forgot-divider"><span>or</span></div>
        <Link className="forgot-back-button" to="/login"><ArrowLeft size={21} /> Back to Login</Link>
      </div>
    </section>
  </main>
}

export default ForgotPassword
