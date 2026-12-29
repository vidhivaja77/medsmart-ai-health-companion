import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Languages, LockKeyhole, Moon, ShieldCheck, Settings as SettingsIcon } from 'lucide-react'
import packageInfo from '../../package.json'
import { DashboardHeader, DashboardSidebar } from './Dashboard.jsx'
import { clearDemoSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { applyUserPreferences, normalizeUserPreferences, saveUserPreferences } from '../utils/userPreferences.js'
import { requestAuthenticatedApi } from '../services/authService.js'
import './Settings.css'

const defaultPreferences = { theme: 'light', language: 'en' }

function SettingsPage() {
  const navigate = useNavigate()
  const [user, setUser] = useState(() => getDemoSessionUser())
  const [settings, setSettings] = useState(defaultPreferences)
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)
  const [feedback, setFeedback] = useState('Loading account preferences…')
  const [feedbackError, setFeedbackError] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [passwordValues, setPasswordValues] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordFeedback, setPasswordFeedback] = useState('')
  const [passwordFeedbackError, setPasswordFeedbackError] = useState(false)
  const firstName = (user?.fullName || 'Account').trim().split(/\s+/)[0] || 'Account'
  const initials = (user?.fullName || 'Account').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'

  const redirectForAuthError = useCallback((error) => {
    if (error.status !== 401) return false
    clearDemoSession()
    navigate('/login', { replace: true, state: { message: 'Your login is missing or expired. Please log in again.' } })
    return true
  }, [navigate])

  useEffect(() => {
    let active = true
    requestAuthenticatedApi('/api/profile')
      .then(({ user: account }) => {
        if (!active) return
        setUser((current) => ({ ...current, id: account.id, fullName: account.name, email: account.email }))
        const preferences = normalizeUserPreferences(account.preferences)
        setSettings(preferences)
        saveUserPreferences(account.email, preferences)
        applyUserPreferences(preferences)
        setLoaded(true)
        setFeedback('Preferences loaded from your MedSmart account.')
        setFeedbackError(false)
      })
      .catch((error) => {
        if (!active || redirectForAuthError(error)) return
        setFeedback(error.message || 'Could not load account preferences.')
        setFeedbackError(true)
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [redirectForAuthError])

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  function update(next) {
    const updated = normalizeUserPreferences({ ...settings, ...next })
    setSettings(updated)
    applyUserPreferences(updated)
    setSaved(false)
    setFeedbackError(false)
  }

  async function save() {
    if (!loaded || saving) return
    setSaving(true)
    setSaved(false)
    setFeedback('Saving account preferences…')
    setFeedbackError(false)
    try {
      const preferences = normalizeUserPreferences(settings)
      const result = await requestAuthenticatedApi('/api/profile/preferences', { method: 'PUT', body: preferences })
      const savedPreferences = normalizeUserPreferences(result.user.preferences)
      setSettings(savedPreferences)
      saveUserPreferences(result.user.email, savedPreferences)
      applyUserPreferences(savedPreferences)
      setSaved(true)
      setFeedback('Preferences saved to your account.')
    } catch (error) {
      if (redirectForAuthError(error)) return
      setFeedback(error.message || 'Preferences could not be saved.')
      setFeedbackError(true)
    } finally {
      setSaving(false)
    }
  }

  async function changePassword(event) {
    event.preventDefault()
    if (passwordSaving) return
    const newPasswordBytes = new TextEncoder().encode(passwordValues.newPassword).length
    if (!passwordValues.currentPassword) {
      setPasswordFeedback('Enter your current password.')
      setPasswordFeedbackError(true)
      return
    }
    if (newPasswordBytes < 8 || newPasswordBytes > 72) {
      setPasswordFeedback('New password must be at least 8 characters and no more than 72 UTF-8 bytes.')
      setPasswordFeedbackError(true)
      return
    }
    if (passwordValues.newPassword !== passwordValues.confirmPassword) {
      setPasswordFeedback('New password and confirmation do not match.')
      setPasswordFeedbackError(true)
      return
    }
    setPasswordSaving(true)
    setPasswordFeedback('Changing password…')
    setPasswordFeedbackError(false)
    try {
      const result = await requestAuthenticatedApi('/api/auth/change-password', {
        method: 'PUT',
        body: { currentPassword: passwordValues.currentPassword, newPassword: passwordValues.newPassword },
      })
      setPasswordValues({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordFeedback(result.message || 'Password changed successfully.')
    } catch (error) {
      if (redirectForAuthError(error)) return
      setPasswordFeedback(error.message || 'Password could not be changed.')
      setPasswordFeedbackError(true)
    } finally {
      setPasswordSaving(false)
    }
  }

  return <main className="dashboard-page settings-page" aria-busy={loading || saving}>
    <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} />
    <section className="dashboard-main">
      <DashboardHeader search={search} setSearch={setSearch} user={{ fullName: user?.fullName || 'Account', firstName, initials }} onLogout={logout} />
      <div className="workspace-content">
        <div className="workspace-heading">
          <button className="workspace-menu-button" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><span>☰</span></button>
          <div><h1>Settings</h1><p>Preferences for your MedSmart account.</p></div>
        </div>
        <section className="settings-card" aria-labelledby="settings-display-title">
          <header><span className="settings-icon"><Moon size={19} /></span><div><h2 id="settings-display-title">Display</h2><p>Set your preferred appearance.</p></div></header>
          <label className="settings-select-row"><span><strong>Theme</strong><small>Choose a light or dark appearance.</small></span><select disabled={loading || saving || !loaded} value={settings.theme} onChange={(event) => update({ theme: event.target.value })}><option value="light">Light</option><option value="dark">Dark</option></select></label>
        </section>
        <section className="settings-card" aria-labelledby="settings-language-title">
          <header><span className="settings-icon"><Languages size={19} /></span><div><h2 id="settings-language-title">Language</h2><p>English is currently the only fully supported language.</p></div></header>
          <label className="settings-select-row"><span><strong>Language</strong><small>Additional languages are not yet available.</small></span><select disabled={loading || saving || !loaded} value="en" aria-label="Language"><option value="en">English</option></select></label>
        </section>
        <section className="settings-card" aria-labelledby="settings-security-title">
          <header><span className="settings-icon"><ShieldCheck size={19} /></span><div><h2 id="settings-security-title">Privacy &amp; Security</h2><p>Your account data is accessed through your signed-in account.</p></div></header>
          <div className="settings-security-row"><span><strong>Password</strong><small>Change your password after verifying your current one.</small></span><button className="settings-secondary-button" type="button" onClick={() => { setShowPasswordForm((open) => !open); setPasswordFeedback('') }}><LockKeyhole size={15} />{showPasswordForm ? 'Cancel' : 'Change Password'}</button></div>
          {showPasswordForm && <form className="settings-password-form" onSubmit={changePassword}>
            <label>Current password<input type="password" autoComplete="current-password" value={passwordValues.currentPassword} onChange={(event) => setPasswordValues((values) => ({ ...values, currentPassword: event.target.value }))} disabled={passwordSaving} required /></label>
            <label>New password<input type="password" autoComplete="new-password" value={passwordValues.newPassword} onChange={(event) => setPasswordValues((values) => ({ ...values, newPassword: event.target.value }))} disabled={passwordSaving} minLength={8} required /></label>
            <label>Confirm new password<input type="password" autoComplete="new-password" value={passwordValues.confirmPassword} onChange={(event) => setPasswordValues((values) => ({ ...values, confirmPassword: event.target.value }))} disabled={passwordSaving} minLength={8} required /></label>
            <p className={passwordFeedbackError ? 'error' : ''} role={passwordFeedbackError ? 'alert' : 'status'}>{passwordFeedback}</p>
            <button className="workspace-primary-button" type="submit" disabled={passwordSaving}>{passwordSaving ? 'Changing…' : 'Update Password'}</button>
          </form>}
          <p className="settings-security-note">Passwords are stored as secure one-way hashes. Existing sign-in tokens expire normally after a password change.</p>
        </section>
        <section className="settings-card" aria-labelledby="settings-about-title">
          <header><span className="settings-icon"><SettingsIcon size={19} /></span><div><h2 id="settings-about-title">About MedSmart</h2><p>Project information and important usage details.</p></div></header>
          <dl className="settings-about-details"><div><dt>App</dt><dd>MedSmart</dd></div><div><dt>Version</dt><dd>{packageInfo.version}</dd></div><div><dt>About</dt><dd>A college project for organizing medicines, prescription uploads, and personal health records.</dd></div></dl>
          <p className="settings-disclaimer">Medical disclaimer: MedSmart is for personal organization and general information. It does not provide a diagnosis or replace advice from a qualified healthcare professional.</p>
          <Link className="settings-help-link" to="/contact">Help &amp; Feedback</Link>
        </section>
        <div className="settings-actions"><p className={feedbackError ? 'error' : ''} role={feedbackError ? 'alert' : 'status'}>{feedback}</p><button className="workspace-primary-button" type="button" disabled={loading || saving || !loaded} onClick={save}>{saving ? 'Saving…' : saved ? <><Check size={16} /> Saved</> : <><SettingsIcon size={16} /> Save Settings</>}</button></div>
      </div>
    </section>
  </main>
}

export default SettingsPage
