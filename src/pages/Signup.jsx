import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { BrandingPanel, MedSmartLogo } from './Login.jsx'
import './Signup.css'
import { setAuthToken, submitAuthRequest } from '../services/authService.js'
import { createApiUserSession } from '../utils/demoAuth.js'
import { applyUserPreferences, saveUserPreferences } from '../utils/userPreferences.js'

function Signup() {
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [registrationError, setRegistrationError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const errors = {
    fullName: !fullName.trim() ? 'Please enter your full name.' : '',
    email: !email.trim()
      ? 'Please enter your email address.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? 'Enter a valid email address.'
        : '',
    password: !password
      ? 'Please enter a password.'
      : password.length < 8
        ? 'Password must be at least 8 characters.'
        : '',
    confirmPassword: !confirmPassword
      ? 'Please confirm your password.'
      : confirmPassword !== password
        ? 'Passwords do not match.'
        : '',
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setSubmitted(true)
    setRegistrationError('')
    if (Object.values(errors).some(Boolean)) return
    setIsSubmitting(true)
    try {
      const result = await submitAuthRequest('/api/auth/signup', {
        name: fullName.trim(),
        email: email.trim(),
        password,
      })
      if (!result.token) throw new Error('The backend did not return an authentication token. Please try again.')
      createApiUserSession(result.user)
      setAuthToken(result.token)
      saveUserPreferences(result.user.email, result.user.preferences)
      applyUserPreferences(result.user.preferences)
      navigate('/dashboard', { replace: true, state: { message: result.message || 'Signup successful.' } })
    } catch (error) {
      setRegistrationError(error.message || 'Signup could not be completed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function fieldError(name) {
    return submitted && errors[name]
      ? <p className="field-error" id={`${name}-error`}>{errors[name]}</p>
      : null
  }

  return (
    <main className="login-page signup-page">
      <BrandingPanel />
      <section className="login-panel signup-panel" aria-labelledby="signup-title">
        <div className="login-panel-inner signup-panel-inner">
          <MedSmartLogo className="login-panel-brand" />
          <h1 id="signup-title">Create Your Account</h1>
          <p className="login-subtitle">Join MedSmart and take control of your health</p>
          <p className="demo-auth-notice signup-demo-notice">Your account is created through the MedSmart backend. Your password is never saved in browser storage.</p>

          <form className="login-form signup-form" onSubmit={handleSubmit} noValidate>
            <div className="input-wrap" data-invalid={Boolean(submitted && errors.fullName)}>
              <UserRound size={19} aria-hidden="true" />
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                placeholder="Full Name"
                aria-label="Full Name"
                aria-invalid={Boolean(submitted && errors.fullName)}
                aria-describedby={submitted && errors.fullName ? 'fullName-error' : undefined}
                value={fullName}
                onChange={(event) => { setFullName(event.target.value); setRegistrationError('') }}
              />
            </div>
            {fieldError('fullName')}

            <div className="input-wrap" data-invalid={Boolean(submitted && errors.email)}>
              <Mail size={19} aria-hidden="true" />
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="Email address"
                aria-label="Email address"
                aria-invalid={Boolean(submitted && errors.email)}
                aria-describedby={submitted && errors.email ? 'email-error' : undefined}
                value={email}
                onChange={(event) => { setEmail(event.target.value); setRegistrationError('') }}
              />
            </div>
            {fieldError('email')}

            <div className="input-wrap" data-invalid={Boolean(submitted && errors.password)}>
              <LockKeyhole size={19} aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                placeholder="Password"
                aria-label="Password"
                aria-invalid={Boolean(submitted && errors.password)}
                aria-describedby={submitted && errors.password ? 'password-error' : undefined}
                value={password}
                onChange={(event) => { setPassword(event.target.value); setRegistrationError('') }}
              />
              <button className="visibility-toggle" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldError('password')}

            <div className="input-wrap" data-invalid={Boolean(submitted && errors.confirmPassword)}>
              <LockKeyhole size={19} aria-hidden="true" />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Confirm Password"
                aria-label="Confirm Password"
                aria-invalid={Boolean(submitted && errors.confirmPassword)}
                aria-describedby={submitted && errors.confirmPassword ? 'confirmPassword-error' : undefined}
                value={confirmPassword}
                onChange={(event) => { setConfirmPassword(event.target.value); setRegistrationError('') }}
              />
              <button className="visibility-toggle" type="button" onClick={() => setShowConfirmPassword((shown) => !shown)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}>
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldError('confirmPassword')}

            <button className="login-submit" type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? 'Creating Account…' : 'Sign Up'}</button>
          </form>

          {registrationError && <p className="login-auth-feedback" role="alert">{registrationError}</p>}

          <p className="signup-prompt">Already have an account? <Link className="text-link" to="/login">Login</Link></p>
        </div>
      </section>
    </main>
  )
}

export default Signup
