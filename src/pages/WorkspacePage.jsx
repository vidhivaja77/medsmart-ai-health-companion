import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bell, CalendarDays, Check, Clock3, Edit3, Pill, Plus, Settings, ShieldPlus, Trash2, X } from 'lucide-react'
import { DashboardHeader, DashboardSidebar } from './Dashboard.jsx'
import { clearDemoSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { requestAuthenticatedApi } from '../services/authService.js'
import { medicineScheduleIssues, reminderScheduleData } from '../utils/reminderSchedule.js'
import './WorkspacePage.css'

const pageContent = {
  '/reminders': { title: 'Reminders', subtitle: 'Review schedules and record dose status.', icon: Bell },
  '/settings': { title: 'Settings', subtitle: 'Manage your preferences.', icon: Settings },
}

const emptyDraft = { name: '', strength: '', dosage: '', frequency: '', scheduleText: '', startDate: '', endDate: '' }
function formatDoseDate(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

function MedicineForm({ medicine, onClose, onSave, saving }) {
  const [draft, setDraft] = useState(medicine ? {
    name: medicine.name,
    strength: medicine.strength,
    dosage: medicine.dosage,
    frequency: medicine.frequency,
    scheduleText: (medicine.schedule || []).join(', '),
    startDate: medicine.startDate || '',
    endDate: medicine.endDate || '',
  } : emptyDraft)
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    if (['name', 'dosage', 'frequency', 'scheduleText'].some((key) => !draft[key].trim())) {
      setError('Enter the medicine name, dosage, frequency, and at least one schedule time. Strength is optional.')
      return
    }
    const schedule = draft.scheduleText.split(',').map((time) => time.trim()).filter(Boolean)
    if (!schedule.length) {
      setError('Add at least one schedule time.')
      return
    }
    onSave({ ...(medicine || {}), ...draft, schedule, name: draft.name.trim(), strength: draft.strength.trim(), dosage: draft.dosage.trim(), frequency: draft.frequency.trim(), status: medicine?.status || 'Active' })
  }

  function update(key, value) {
    setDraft((current) => ({ ...current, [key]: value }))
    setError('')
  }

  return (
    <div className="medicine-modal-shade" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="medicine-modal" role="dialog" aria-modal="true" aria-labelledby="medicine-form-title">
        <div className="medicine-modal-heading"><div><span>MEDSMART</span><h2 id="medicine-form-title">{medicine ? 'Edit medicine' : 'Add medicine'}</h2></div><button type="button" className="medicine-icon-button" aria-label="Close form" onClick={onClose}><X size={19} /></button></div>
        <form onSubmit={submit}>
          <div className="medicine-form-grid">
            <label>Medicine name<input autoFocus value={draft.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Paracetamol" /></label>
            <label>Strength <span>(optional)</span><input value={draft.strength} onChange={(event) => update('strength', event.target.value)} placeholder="e.g. 500 mg" /></label>
            <label>Dosage<input value={draft.dosage} onChange={(event) => update('dosage', event.target.value)} placeholder="e.g. 1 tablet" /></label>
            <label>Frequency<input value={draft.frequency} onChange={(event) => update('frequency', event.target.value)} placeholder="e.g. Twice a day" /></label>
            <label className="medicine-form-wide">Schedule times<input value={draft.scheduleText} onChange={(event) => update('scheduleText', event.target.value)} placeholder="08:00 AM, 08:00 PM" /><small>Separate times with commas. Add weekday labels when needed.</small></label>
            <label>Start date <span>(optional)</span><input type="date" value={draft.startDate} onChange={(event) => update('startDate', event.target.value)} /></label>
            <label>End date <span>(optional)</span><input type="date" value={draft.endDate} onChange={(event) => update('endDate', event.target.value)} /></label>
          </div>
          {error && <p className="medicine-form-error" role="alert">{error}</p>}
          <div className="medicine-modal-actions"><button className="medicine-cancel" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="workspace-primary-button" type="submit" disabled={saving}><Check size={16} /> {saving ? 'Saving…' : medicine ? 'Save Changes' : 'Save Medicine'}</button></div>
        </form>
      </section>
    </div>
  )
}

function MedicineCard({ medicine, onEdit, onDelete, onToggle }) {
  return (
    <article className="medicine-card">
      <span className="medicine-card-icon"><Pill size={21} /></span>
      <div className="medicine-card-main">
        <div className="medicine-card-title-row"><div><h2>{medicine.name}{medicine.strength ? ` ${medicine.strength}` : ''}</h2><p>{medicine.dosage} <span>·</span> {medicine.frequency}</p></div><span className={`medicine-status ${medicine.status === 'Completed' ? 'completed' : ''}`}>{medicine.status || 'Active'}</span></div>
        <div className="medicine-schedule-chips">{(medicine.schedule || []).map((time) => <span key={time}><Clock3 size={12} />{time}</span>)}</div>
        {(medicine.startDate || medicine.endDate) && <p className="medicine-date-range">{medicine.startDate || 'No start date'}{medicine.endDate ? ` – ${medicine.endDate}` : ''}</p>}
        <div className="medicine-card-actions"><button className="medicine-edit-button" type="button" onClick={() => onEdit(medicine)}><Edit3 size={14} /> Edit</button><button className="medicine-state-button" type="button" onClick={() => onToggle(medicine)}>{medicine.status === 'Completed' ? <><Check size={14} /> Reactivate</> : <><Check size={14} /> Complete</>}</button><button className="medicine-delete-button" type="button" onClick={() => onDelete(medicine)}><Trash2 size={14} /> Delete</button></div>
      </div>
    </article>
  )
}

function ReminderList({ search }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState('Today')
  const [medicines, setMedicines] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [savingDoseId, setSavingDoseId] = useState('')
  const [actionError, setActionError] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([requestAuthenticatedApi('/api/medicines'), requestAuthenticatedApi('/api/reminders')])
      .then(([medicineResult, reminderResult]) => {
        if (!active) return
        setMedicines(Array.isArray(medicineResult.medicines) ? medicineResult.medicines : [])
        setHistory(Array.isArray(reminderResult.reminders) ? reminderResult.reminders : [])
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Please log in again to view your reminders.' } })
          return
        }
        setLoadError(error.message || 'Reminders could not be loaded. Please try again.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [loadAttempt, navigate])

  const today = new Date()
  const scheduleIssues = medicineScheduleIssues(medicines)
  const { todayDoses, upcoming: upcomingDoseList, history: doseHistory } = reminderScheduleData(medicines, history, today)
  const visibleToday = todayDoses.filter((dose) => !search.trim() || `${dose.medicineName} ${dose.strength} ${dose.dosage} ${dose.time}`.toLowerCase().includes(search.trim().toLowerCase()))
  const visibleUpcoming = upcomingDoseList.filter((dose) => !search.trim() || `${dose.medicineName} ${dose.strength} ${dose.dosage} ${dose.time}`.toLowerCase().includes(search.trim().toLowerCase()))
  const visibleHistory = doseHistory
    .filter((entry) => !search.trim() || `${entry.title} ${entry.dosage} ${entry.time}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => `${b.date} ${b.updatedAt || b.createdAt}`.localeCompare(`${a.date} ${a.updatedAt || a.createdAt}`))
  const hasSchedules = medicines.some((medicine) => String(medicine.status || 'Active').toLowerCase() !== 'completed' && (Array.isArray(medicine.schedule) ? medicine.schedule.length : Boolean(medicine.schedule)))

  async function saveDoseStatus(dose, status) {
    if (savingDoseId) return
    setSavingDoseId(dose.id)
    setActionError('')
    try {
      const result = await requestAuthenticatedApi('/api/reminders', {
        method: 'POST',
        body: {
          medicineId: dose.medicineId,
          title: `${dose.medicineName}${dose.strength ? ` ${dose.strength}` : ''}`,
          dosage: dose.dosage,
          date: dose.date,
          time: dose.time,
          status,
        },
      })
      setHistory((current) => [...current.filter((entry) => !(entry.medicineId === result.reminder.medicineId && entry.date === result.reminder.date && entry.time === result.reminder.time)), result.reminder])
    } catch (error) {
      if (error.status === 401) {
        clearDemoSession()
        navigate('/login', { replace: true, state: { message: 'Please log in again to update your reminders.' } })
      } else setActionError(error.message || 'Dose status could not be saved. Please try again.')
    } finally {
      setSavingDoseId('')
    }
  }

  function doseState(dose) {
    if (dose.record?.status === 'Taken') return 'Taken'
    if (dose.record?.status === 'Missed') return 'Missed'
    return dose.dueAt <= today ? 'Overdue' : 'Upcoming'
  }

  function doseRows(doses, showDate = false) {
    return doses.map((dose) => {
      const state = doseState(dose)
      return <article className={`reminder-dose-row state-${state.toLowerCase()}`} key={dose.id}>
        <span className="reminder-dose-time">{showDate && <small>{formatDoseDate(dose.date)}</small>}{dose.time.replace(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+/i, '')}</span>
        <span className="reminder-dose-icon"><Pill size={17} /></span>
        <span className="reminder-dose-info"><strong>{dose.medicineName}{dose.strength ? ` ${dose.strength}` : ''}</strong><small>{dose.dosage}</small></span>
        {state === 'Upcoming' ? <span className="reminder-dose-status">Upcoming</span>
          : state === 'Taken' ? <span className="reminder-dose-status taken"><Check size={13} /> Taken</span>
            : state === 'Missed' ? <span className="reminder-dose-status missed">Missed</span>
              : <div className="reminder-dose-actions">
                <button className="reminder-status-button taken" type="button" disabled={Boolean(savingDoseId)} onClick={() => saveDoseStatus(dose, 'Taken')}><Check size={14} /> {savingDoseId === dose.id ? 'Saving…' : 'Mark as Taken'}</button>
                <button className="reminder-status-button missed" type="button" disabled={Boolean(savingDoseId)} onClick={() => saveDoseStatus(dose, 'Missed')}>{savingDoseId === dose.id ? 'Saving…' : 'Mark as Missed'}</button>
              </div>}
      </article>
    })
  }

  return (
    <div className="reminders-content">
      <div className="reminder-tabs" role="tablist" aria-label="Reminder history range">
        {['Today', 'Upcoming', 'History'].map((item) => <button key={item} role="tab" type="button" aria-selected={tab === item} className={tab === item ? 'selected' : ''} onClick={() => setTab(item)}>{item}</button>)}
      </div>
      <p className="reminder-manual-note">Track your medicine doses here. Mark each due dose as Taken or Missed.</p>
      {actionError && <div className="workspace-notice" role="alert">{actionError}<button type="button" onClick={() => setActionError('')} aria-label="Dismiss notice">×</button></div>}
      {!loading && !loadError && (scheduleIssues.missing > 0 || scheduleIssues.invalid > 0) && <div className="workspace-notice reminder-schedule-notice" role="status">{scheduleIssues.missing > 0 && `${scheduleIssues.missing} active medicine${scheduleIssues.missing === 1 ? ' has' : 's have'} no schedule and will not appear here. `}{scheduleIssues.invalid > 0 && `${scheduleIssues.invalid} active medicine${scheduleIssues.invalid === 1 ? ' has' : 's have'} an invalid or incomplete schedule and will not appear here.`}<Link to="/medicines">Manage Medicines</Link></div>}
      {loading ? <section className="reminder-list" role="status"><div className="reminder-empty"><h3>Loading reminders…</h3></div></section>
        : loadError ? <section className="reminder-list" role="alert"><div className="reminder-empty"><h3>Could not load reminders</h3><p>{loadError}</p><button className="workspace-primary-button" type="button" onClick={() => { setLoading(true); setLoadError(''); setLoadAttempt((attempt) => attempt + 1) }}>Try Again</button></div></section> : <>
      <section className="reminder-list" aria-label={`${tab} medicine doses`}>
        <div className="reminder-date-heading"><CalendarDays size={16} /><h2>{tab === 'Today' ? `Today, ${today.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}` : tab === 'Upcoming' ? 'Upcoming doses' : 'Dose history'}</h2></div>
        {tab === 'Today' ? visibleToday.length ? doseRows(visibleToday) : <div className="reminder-empty"><span className="workspace-empty-icon"><Bell size={22} /></span><h3>{hasSchedules ? 'No doses scheduled for today' : 'No schedule details yet'}</h3><p>{hasSchedules ? 'Your saved schedules do not include a dose for today.' : 'Add schedule times to your medicines to see today’s doses here.'}</p><Link to="/medicines" className="workspace-back-link">Manage Medicines <ArrowRight size={15} /></Link></div>
          : tab === 'Upcoming' ? visibleUpcoming.length ? doseRows(visibleUpcoming, true) : <div className="reminder-empty"><span className="workspace-empty-icon"><CalendarDays size={22} /></span><h3>No upcoming doses found</h3><p>Ongoing schedules are shown for the next 30 days. Saved future start or end dates extend the range when needed.</p><Link to="/medicines" className="workspace-back-link">Manage Medicines <ArrowRight size={15} /></Link></div>
            : visibleHistory.length ? visibleHistory.map((entry) => <article className={`reminder-dose-row state-${entry.status.toLowerCase()}`} key={entry.id}><span className="reminder-dose-time"><small>{formatDoseDate(entry.date)}</small>{entry.time.replace(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+/i, '')}</span><span className="reminder-dose-icon"><Pill size={17} /></span><span className="reminder-dose-info"><strong>{entry.title}</strong><small>{entry.dosage} · Recorded {new Date(entry.updatedAt || entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></span><span className={`reminder-dose-status ${entry.status.toLowerCase()}`}>{entry.status}</span></article>) : <div className="reminder-empty"><span className="workspace-empty-icon"><Clock3 size={22} /></span><h3>No dose history yet</h3><p>Doses you mark as Taken or Missed will appear here. Missed doses are never inferred from a closed browser.</p></div>}
      </section>
      </>}
    </div>
  )
}

function WorkspacePage() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const isMedicinesPage = pathname === '/medicines'
  const isRemindersPage = pathname === '/reminders'
  const user = getDemoSessionUser()
  const displayName = user?.fullName || 'Account'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [medicines, setMedicines] = useState([])
  const [medicinesLoadStatus, setMedicinesLoadStatus] = useState(isMedicinesPage ? 'loading' : 'loaded')
  const [medicineLoadAttempt, setMedicineLoadAttempt] = useState(0)
  const [medicineSaving, setMedicineSaving] = useState(false)
  const [filter, setFilter] = useState('Active')
  const [formMedicine, setFormMedicine] = useState(undefined)
  const page = pageContent[pathname] || { title: 'MedSmart', subtitle: 'Manage your health information.', icon: ShieldPlus }
  const PageIcon = isMedicinesPage ? Pill : page.icon
  const counts = { Active: medicines.filter((medicine) => medicine.status !== 'Completed').length, Completed: medicines.filter((medicine) => medicine.status === 'Completed').length, All: medicines.length }
  const filteredMedicines = useMemo(() => {
    const query = search.trim().toLowerCase()
    return medicines.filter((medicine) => (filter === 'All' || (filter === 'Completed' ? medicine.status === 'Completed' : medicine.status !== 'Completed'))
      && (!query || Object.values(medicine).some((value) => String(Array.isArray(value) ? value.join(' ') : value).toLowerCase().includes(query))))
  }, [medicines, filter, search])

  useEffect(() => {
    if (!isMedicinesPage) return undefined
    let active = true
    requestAuthenticatedApi('/api/medicines')
      .then((result) => {
        if (active) {
          setMedicines(Array.isArray(result.medicines) ? result.medicines : [])
          setMedicinesLoadStatus('loaded')
        }
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Please log in again to view your medicines.' } })
          return
        }
        setMedicinesLoadStatus('error')
        setNotice(error.message || 'Medicines could not be loaded. Please try again.')
      })
    return () => { active = false }
  }, [isMedicinesPage, medicineLoadAttempt, navigate])

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  async function saveMedicine(draft) {
    if (isMedicinesPage) {
      if (medicineSaving) return
      setMedicineSaving(true)
      const medicineId = draft.id
      const medicineData = { ...draft }
      delete medicineData.id
      delete medicineData.scheduleText
      try {
        const result = await requestAuthenticatedApi(medicineId ? `/api/medicines/${encodeURIComponent(medicineId)}` : '/api/medicines', {
          method: medicineId ? 'PUT' : 'POST',
          body: medicineData,
        })
        setMedicines((current) => medicineId
          ? current.map((medicine) => medicine.id === medicineId ? result.medicine : medicine)
          : [result.medicine, ...current])
        setNotice(result.message || (medicineId ? 'Medicine updated.' : 'Medicine added.'))
        setFormMedicine(undefined)
      } catch (error) {
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Please log in again to manage your medicines.' } })
        } else setNotice(error.message || 'The medicine could not be saved. Please try again.')
      } finally {
        setMedicineSaving(false)
      }
      return
    }
    return
  }

  async function deleteMedicine(medicine) {
    if (!window.confirm(`Delete ${medicine.name} from My Medicines?`)) return
    if (isMedicinesPage) {
      if (medicineSaving) return
      setMedicineSaving(true)
      try {
        const result = await requestAuthenticatedApi(`/api/medicines/${encodeURIComponent(medicine.id)}`, { method: 'DELETE' })
        setMedicines((current) => current.filter((item) => item.id !== medicine.id))
        setNotice(result.message || `${medicine.name} was deleted.`)
      } catch (error) {
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Please log in again to manage your medicines.' } })
        } else setNotice(error.message || 'The medicine could not be deleted. Please try again.')
      } finally {
        setMedicineSaving(false)
      }
      return
    }
    return
  }

  async function toggleStatus(medicine) {
    const status = medicine.status === 'Completed' ? 'Active' : 'Completed'
    if (isMedicinesPage) {
      if (medicineSaving) return
      setMedicineSaving(true)
      try {
        const result = await requestAuthenticatedApi(`/api/medicines/${encodeURIComponent(medicine.id)}`, { method: 'PUT', body: { status } })
        setMedicines((current) => current.map((item) => item.id === medicine.id ? result.medicine : item))
        setNotice(result.message || `${medicine.name} marked ${status.toLowerCase()}.`)
      } catch (error) {
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Please log in again to manage your medicines.' } })
        } else setNotice(error.message || 'The medicine status could not be updated. Please try again.')
      } finally {
        setMedicineSaving(false)
      }
      return
    }
    return
  }

  return (
    <main className="dashboard-page workspace-page">
      <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} />
      <section className="dashboard-main">
        <DashboardHeader search={search} setSearch={setSearch} user={{ fullName: displayName, firstName, initials }} onLogout={logout} />
        <div className="workspace-content">
          <div className="workspace-heading">
            <button className="workspace-menu-button" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><span>☰</span></button>
            <div><h1>{isMedicinesPage ? 'My Medicines' : page.title}</h1><p>{isMedicinesPage ? 'Manage your medicines and schedule.' : page.subtitle}</p></div>
            {isMedicinesPage && <button className="workspace-primary-button" type="button" onClick={() => { setNotice(''); setFormMedicine(null) }}><Plus size={17} /> Add Medicine</button>}
          </div>

          {notice && <div className="workspace-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}

          {isMedicinesPage ? <>
            <div className="medicine-filters" role="tablist" aria-label="Filter medicines">
              {['Active', 'Completed', 'All'].map((tab) => <button key={tab} type="button" role="tab" aria-selected={filter === tab} className={filter === tab ? 'selected' : ''} onClick={() => setFilter(tab)}>{tab}<span>{counts[tab]}</span></button>)}
            </div>
            {medicinesLoadStatus === 'loading' ? <section className="medicine-empty-state" role="status"><h2>Loading your medicines…</h2></section> : medicinesLoadStatus === 'error' ? <section className="medicine-empty-state" role="alert"><h2>Could not load your medicines</h2><p>Check your connection and try again.</p><button className="workspace-primary-button" type="button" onClick={() => { setNotice(''); setMedicinesLoadStatus('loading'); setMedicineLoadAttempt((attempt) => attempt + 1) }}>Try Again</button></section> : filteredMedicines.length ? <section className="medicine-card-list" aria-label={`${filter} medicines`}>
              {filteredMedicines.map((medicine) => <MedicineCard key={medicine.id} medicine={medicine} onEdit={(item) => setFormMedicine(item)} onDelete={deleteMedicine} onToggle={toggleStatus} />)}
            </section> : <section className="medicine-empty-state"><span className="workspace-empty-icon"><Pill size={24} /></span><h2>{medicines.length ? `No ${filter.toLowerCase()} medicines` : 'No medicines saved yet'}</h2><p>{medicines.length ? 'Choose another filter to see your saved medicines.' : 'Add a medicine to start your saved list. You can also review scan suggestions and choose which details to save.'}</p><div><button className="workspace-primary-button" type="button" onClick={() => { setNotice(''); setFormMedicine(null) }}><Plus size={16} /> Add Medicine</button><Link className="medicine-secondary-button" to="/prescription-scan">Scan Prescription</Link></div><p className="medicine-sample-note">Nothing here is medical advice.</p></section>}
            <p className="workspace-footnote">Your medicines are saved securely to your MedSmart account.</p>
          </> : isRemindersPage ? <ReminderList search={search} /> : (
            <section className="workspace-card placeholder-card">
              <span className="workspace-icon large"><PageIcon size={23} /></span><h2>{page.title}</h2><p>{page.subtitle}</p><p className="workspace-demo-caption">This frontend demo does not connect to health records or external services.</p><Link to="/dashboard" className="workspace-back-link">Return to Dashboard <ArrowRight size={15} /></Link>
            </section>
          )}
        </div>
      </section>
      {formMedicine !== undefined && <MedicineForm medicine={formMedicine} onClose={() => setFormMedicine(undefined)} onSave={saveMedicine} saving={medicineSaving} />}
    </main>
  )
}

export default WorkspacePage
