import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Check, HeartPulse, Mail, Pencil, Phone, UserRound, X } from 'lucide-react'
import { DashboardHeader, DashboardSidebar } from './Dashboard.jsx'
import { clearDemoSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { requestAuthenticatedApi } from '../services/authService.js'
import './Profile.css'

const blankProfile = {
  phone: '', dateOfBirth: '', gender: '', bloodGroup: '', address: '', profilePhoto: '',
  emergencyContact: { name: '', relationship: '', phone: '' },
  medicalInformation: { allergies: '', chronicConditions: '', currentMedications: '', notes: '' },
}

function currentProfile(account) {
  return { ...blankProfile, ...(account?.profile || {}), emergencyContact: { ...blankProfile.emergencyContact, ...(account?.profile?.emergencyContact || {}) }, medicalInformation: { ...blankProfile.medicalInformation, ...(account?.profile?.medicalInformation || {}) } }
}

function formValues(account) {
  const profile = currentProfile(account)
  return {
    fullName: account?.fullName || '', email: account?.email || '', phone: profile.phone,
    dateOfBirth: profile.dateOfBirth, gender: profile.gender, bloodGroup: profile.bloodGroup, address: profile.address,
    emergencyName: profile.emergencyContact.name, relationship: profile.emergencyContact.relationship, emergencyPhone: profile.emergencyContact.phone,
    allergies: profile.medicalInformation.allergies, chronicConditions: profile.medicalInformation.chronicConditions,
    currentMedications: profile.medicalInformation.currentMedications, medicalNotes: profile.medicalInformation.notes,
  }
}

const formSections = {
  personal: { title: 'Personal Information', icon: UserRound, fields: [
    { name: 'fullName', label: 'Full name', required: true }, { name: 'email', label: 'Email address', type: 'email', required: true },
    { name: 'phone', label: 'Phone number', type: 'tel' }, { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
    { name: 'gender', label: 'Gender', type: 'select', options: ['', 'Female', 'Male', 'Non-binary', 'Prefer not to say', 'Other'] },
    { name: 'bloodGroup', label: 'Blood group', type: 'select', options: ['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−', 'Prefer not to say'] },
    { name: 'address', label: 'Address', type: 'textarea', wide: true },
  ] },
  emergency: { title: 'Emergency Contact', icon: Phone, fields: [
    { name: 'emergencyName', label: 'Contact name' }, { name: 'relationship', label: 'Relationship' }, { name: 'emergencyPhone', label: 'Phone number', type: 'tel', wide: true },
  ] },
  medical: { title: 'Medical Information', icon: HeartPulse, fields: [
    { name: 'allergies', label: 'Known allergies', type: 'textarea', wide: true }, { name: 'chronicConditions', label: 'Chronic conditions', type: 'textarea', wide: true },
    { name: 'currentMedications', label: 'Current medications', type: 'textarea', wide: true }, { name: 'medicalNotes', label: 'Other notes', type: 'textarea', wide: true },
  ] },
}

function ProfileEditor({ section, account, saving, onClose, onSave }) {
  const definition = formSections[section]
  const [values, setValues] = useState(() => formValues(account))
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    if (!values.fullName.trim() || !values.email.trim()) {
      setError('Name and email address are required.')
      return
    }
    if (values.phone && values.phone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid phone number or leave it blank.')
      return
    }
    if (values.emergencyPhone && values.emergencyPhone.replace(/\D/g, '').length < 7) {
      setError('Enter a valid emergency contact phone number or leave it blank.')
      return
    }
    if (values.emergencyName.trim() && (!values.relationship.trim() || !values.emergencyPhone.trim())) {
      setError('Add the relationship and phone number for this emergency contact.')
      return
    }
    if (values.dateOfBirth && new Date(values.dateOfBirth) > new Date()) {
      setError('Date of birth cannot be in the future.')
      return
    }
    onSave(values, setError)
  }

  function update(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setError('')
  }

  return <div className="profile-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="profile-editor-modal" role="dialog" aria-modal="true" aria-labelledby="profile-editor-title"><header><span className="profile-editor-icon"><definition.icon size={19} /></span><div><h2 id="profile-editor-title">Edit {definition.title}</h2><p>Profile details are saved to your MedSmart account.</p></div><button type="button" className="profile-close-button" aria-label="Close editor" onClick={onClose}><X size={18} /></button></header><form onSubmit={submit}><div className="profile-form-grid">{definition.fields.map((field) => <label className={field.wide ? 'wide' : ''} key={field.name}>{field.label}{field.type === 'textarea' ? <textarea rows="3" value={values[field.name]} onChange={(event) => update(field.name, event.target.value)} maxLength="1500" /> : field.type === 'select' ? <select value={values[field.name]} onChange={(event) => update(field.name, event.target.value)}>{field.options.map((option) => <option key={option} value={option}>{option || 'Select an option'}</option>)}</select> : <input type={field.type || 'text'} value={values[field.name]} onChange={(event) => update(field.name, event.target.value)} required={field.required} maxLength={field.name === 'address' ? 250 : 120} />}</label>)}</div>{error && <p className="profile-form-error" role="alert">{error}</p>}<footer><button type="button" className="profile-cancel-button" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="profile-save-button" disabled={saving}>{saving ? <span className="profile-spinner" /> : <Check size={16} />}{saving ? 'Saving…' : 'Save Changes'}</button></footer></form></section></div>
}

function InfoRows({ items }) {
  return <div className="profile-info-rows">{items.map(([label, value]) => <div className="profile-info-row" key={label}><span>{label}</span><strong>{value || <em>Not provided</em>}</strong></div>)}</div>
}

function Profile() {
  const navigate = useNavigate()
  const [account, setAccount] = useState(() => getDemoSessionUser())
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [editing, setEditing] = useState('')
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('Loading your account profile…')
  const [feedbackError, setFeedbackError] = useState(false)
  const [profileLoading, setProfileLoading] = useState(true)
  const photoInputRef = useRef(null)
  const profile = currentProfile(account)
  const displayName = account?.fullName || 'Account'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  function setMessage(message, isError = false) {
    setFeedback(message)
    setFeedbackError(isError)
  }

  const redirectForAuthError = useCallback((error) => {
    if (error.status !== 401) return false
    clearDemoSession()
    navigate('/login', { replace: true, state: { message: 'Your login is missing or expired. Please log in again.' } })
    return true
  }, [navigate])

  useEffect(() => {
    let active = true
    requestAuthenticatedApi('/api/profile')
      .then(({ user }) => {
        if (!active) return
        setAccount((current) => ({ ...current, id: user.id, fullName: user.name, email: user.email, profile: user.profile || {} }))
        setMessage('Profile loaded from your MedSmart account.')
      })
      .catch((error) => {
        if (!active || redirectForAuthError(error)) return
        setMessage(error.message || 'Could not load your profile.', true)
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })
    return () => { active = false }
  }, [navigate, redirectForAuthError])

  async function saveProfile(values, setFormError) {
    if (values.email.trim().toLowerCase() !== account?.email) {
      const error = 'Email address updates are not available yet.'
      setFormError(error)
      setMessage(error, true)
      return
    }
    setSaving(true)
    setMessage('Saving profile…')
    try {
      const nextProfile = {
        ...profile,
        phone: values.phone.trim(), dateOfBirth: values.dateOfBirth, gender: values.gender, bloodGroup: values.bloodGroup, address: values.address.trim(),
        emergencyContact: { name: values.emergencyName.trim(), relationship: values.relationship.trim(), phone: values.emergencyPhone.trim() },
        medicalInformation: { allergies: values.allergies.trim(), chronicConditions: values.chronicConditions.trim(), currentMedications: values.currentMedications.trim(), notes: values.medicalNotes.trim() },
      }
      const { user: savedUser } = await requestAuthenticatedApi('/api/profile', {
        method: 'PUT',
        body: { name: values.fullName.trim(), profile: nextProfile },
      })
      setAccount((current) => ({ ...current, id: savedUser.id, fullName: savedUser.name, email: savedUser.email, profile: savedUser.profile || {} }))
      setEditing('')
      setMessage('Profile details saved to your MedSmart account.')
    } catch (error) {
      if (redirectForAuthError(error)) return
      const errorMessage = error.message || 'Could not save the profile to your account.'
      setFormError(errorMessage)
      setMessage(errorMessage, true)
    } finally {
      setSaving(false)
    }
  }

  async function uploadPhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('Choose a JPG, PNG, or WebP profile image.', true)
      return
    }
    if (file.size > 1024 * 1024) {
      setMessage('Profile images must be 1 MB or smaller.', true)
      return
    }
    setSaving(true)
    setMessage('Saving profile photo…')
    try {
      const photo = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('Could not read the selected image.'))
        reader.readAsDataURL(file)
      })
      const { user: savedUser } = await requestAuthenticatedApi('/api/profile', {
        method: 'PUT',
        body: { profile: { profilePhoto: String(photo) } },
      })
      setAccount((current) => ({ ...current, profile: savedUser.profile || {} }))
      setMessage('Profile photo saved to your MedSmart account.')
    } catch (error) {
      if (redirectForAuthError(error)) return
      setMessage(error.message || 'Could not save the profile photo.', true)
    } finally {
      setSaving(false)
    }
  }

  const personalItems = [['Full Name', displayName], ['Email Address', account?.email], ['Phone Number', profile.phone], ['Date of Birth', profile.dateOfBirth ? new Date(`${profile.dateOfBirth}T00:00:00`).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : ''], ['Gender', profile.gender], ['Blood Group', profile.bloodGroup], ['Address', profile.address]]
  const emergencyItems = [['Contact Name', profile.emergencyContact.name], ['Relationship', profile.emergencyContact.relationship], ['Phone Number', profile.emergencyContact.phone]]
  const medicalItems = [['Known Allergies', profile.medicalInformation.allergies], ['Chronic Conditions', profile.medicalInformation.chronicConditions], ['Current Medications', profile.medicalInformation.currentMedications], ['Other Notes', profile.medicalInformation.notes]]

  return <main className="dashboard-page profile-page" aria-busy={profileLoading}><DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} /><section className="dashboard-main"><DashboardHeader search={search} setSearch={setSearch} user={{ fullName: displayName, firstName, initials }} onLogout={logout} /><div className="profile-content"><div className="profile-page-heading"><button className="profile-mobile-menu" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>☰</button><div><h1>Profile</h1><p>Manage your personal information and preferences.</p></div><button className="profile-edit-main" type="button" onClick={() => setEditing('personal')}><Pencil size={16} />Edit Profile</button></div>

    {feedback && <div className={`profile-feedback${feedbackError ? ' error' : ''}`} role="status"><span>{feedback}</span><button type="button" aria-label="Dismiss message" onClick={() => setFeedback('')}>×</button></div>}

    <section className="profile-banner"><div className="profile-avatar-wrap"><div className="profile-avatar">{profile.profilePhoto ? <img src={profile.profilePhoto} alt={`${displayName} profile`} /> : <span>{initials}</span>}</div><button type="button" aria-label="Upload profile photo" onClick={() => photoInputRef.current?.click()} disabled={saving}><Camera size={15} /></button><input ref={photoInputRef} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadPhoto} /></div><div className="profile-banner-info"><h2>{displayName}</h2><p><Mail size={15} />{account?.email || 'Email not provided'}</p><p><Phone size={15} />{profile.phone || 'Phone not provided'}</p></div><div className="profile-banner-motto"><HeartPulse size={34} /><span>Better Health<br />Brighter Days</span></div><div className="profile-banner-wave" /></section>

    <div className="profile-main-grid"><section className="profile-card personal-card"><header><div><UserRound size={22} /><h2>Personal Information</h2></div><button type="button" onClick={() => setEditing('personal')}><Pencil size={14} />Edit</button></header><InfoRows items={personalItems} /></section><div className="profile-right-stack"><section className="profile-card"><header><div><Phone size={22} /><h2>Emergency Contact</h2></div><button type="button" onClick={() => setEditing('emergency')}><Pencil size={14} />Edit</button></header><InfoRows items={emergencyItems} /></section><section className="profile-card medical-card"><header><div><HeartPulse size={23} /><h2>Medical Information</h2></div><button type="button" onClick={() => setEditing('medical')}><Pencil size={14} />Edit</button></header><InfoRows items={medicalItems} /></section></div></div>

    <p className="profile-footnote">Your profile details are saved to your MedSmart account. Only add health information you want stored with your account.</p></div></section>{editing && <ProfileEditor section={editing} account={account} saving={saving} onClose={() => setEditing('')} onSave={saveProfile} />}</main>
}

export default Profile
