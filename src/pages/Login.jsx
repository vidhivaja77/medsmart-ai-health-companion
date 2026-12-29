import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Heart,
  Leaf,
  LockKeyhole,
  Mail,
  ShieldPlus,
} from 'lucide-react'
import './Login.css'
import { createApiUserSession } from '../utils/demoAuth.js'
import { setAuthToken, submitAuthRequest } from '../services/authService.js'
import { applyUserPreferences, saveUserPreferences } from '../utils/userPreferences.js'

export function MedSmartLogo({ className = '' }) {
  return (
    <Link className={`login-brand ${className}`} to="/" aria-label="MedSmart home">
      <span className="login-brand-mark"><ShieldPlus size={23} strokeWidth={2.7} /></span>
      <span><strong>Med</strong><b>Smart</b></span>
    </Link>
  )
}

export function BrandingPanel() {
  return (
    <aside className="branding-panel">
      <div className="brand-art" aria-hidden="true">
        <div className="brand-art-glow" />
        <span className="big-medical-mark"><ShieldPlus size={76} strokeWidth={2.8} /></span>
        <Leaf className="leaf leaf-left" size={80} strokeWidth={1.2} />
        <Leaf className="leaf leaf-middle" size={67} strokeWidth={1.2} />
        <Leaf className="leaf leaf-right" size={84} strokeWidth={1.2} />
        <span className="art-spark spark-one" />
        <span className="art-spark spark-two" />
      </div>
      <div className="branding-copy">
        <h2>Better Health<br />Brighter Tomorrow</h2>
        <p>Track · Understand · Stay Healthy</p>
      </div>
    </aside>
  )
}

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [emailTouched, setEmailTouched] = useState(false)
  const [message, setMessage] = useState(location.state?.message || '')
  const [submitted, setSubmitted] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const emailError = !email.trim()
    ? 'Please enter your email address.'
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      ? 'Enter a valid email address.'
      : ''
  const passwordError = submitted && !password ? 'Please enter your password.' : ''

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) return
    setSubmitted(true)
    setEmailTouched(true)
    setMessage('')
    setLoginError('')
    if (emailError || !password) return
    setIsSubmitting(true)
    try {
      const result = await submitAuthRequest('/api/auth/login', { email: email.trim(), password })
      if (!result.token) throw new Error('The backend did not return an authentication token. Please try again.')
      createApiUserSession(result.user)
      setAuthToken(result.token)
      saveUserPreferences(result.user.email, result.user.preferences)
      applyUserPreferences(result.user.preferences)
      navigate('/dashboard', { replace: true, state: { message: result.message || 'Login successful.' } })
    } catch (error) {
      setLoginError(error.message || 'Login could not be completed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <BrandingPanel />
      <section className="login-panel" aria-labelledby="welcome-title">
        <div className="login-panel-inner">
          <MedSmartLogo className="login-panel-brand" />
          <Link className="back-home" to="/" aria-label="Back to home"><ArrowLeft size={15} /> Home</Link>
          <h1 id="welcome-title">Welcome Back</h1>
          <p className="login-subtitle">Login to continue your health journey</p>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            <div className="input-wrap">
              <Mail size={19} aria-hidden="true" />
              <input
                type="email"
                name="email"
                autoComplete="email"
                placeholder="Email address"
                aria-label="Email address"
                aria-invalid={Boolean(emailTouched && emailError)}
                aria-describedby={emailTouched && emailError ? 'email-error' : undefined}
                value={email}
                onBlur={() => setEmailTouched(true)}
                onChange={(event) => { setEmail(event.target.value); setMessage(''); setLoginError('') }}
              />
            </div>
            {emailTouched && emailError && <p className="field-error" id="email-error">{emailError}</p>}

            <div className="input-wrap">
              <LockKeyhole size={19} aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Password"
                aria-label="Password"
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? 'password-error' : undefined}
                value={password}
                onChange={(event) => { setPassword(event.target.value); setMessage(''); setLoginError('') }}
              />
              <button className="visibility-toggle" type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {passwordError && <p className="field-error" id="password-error">{passwordError}</p>}

            <div className="login-options">
              <label className="remember-option">
                <input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} />
                <span>Remember me</span>
              </label>
              <Link className="text-link" to="/forgot-password">Forgot password?</Link>
            </div>

            <button className="login-submit" type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>{isSubmitting ? 'Logging in…' : 'Login'}</button>
          </form>

          {loginError && <div className="login-auth-feedback" role="alert">{loginError}</div>}

          {message && <p className="login-message" role="status">{message}</p>}
          <p className="demo-auth-notice">The backend verifies your login. This API does not issue a persistent authentication token.</p>
          <p className="signup-prompt">Don't have an account? <Link className="text-link" to="/signup">Sign Up</Link></p>
          <Heart className="panel-heart" size={14} aria-hidden="true" />
        </div>
      </section>
    </main>
  )
}

export default Login
