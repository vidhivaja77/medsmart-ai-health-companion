import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  Bot,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  Clock3,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Pill,
  Plus,
  ScanLine,
  Search,
  Settings,
  ShieldPlus,
  UserRound,
  X,
} from 'lucide-react'
import './Dashboard.css'
import { clearDemoSession, createApiUserSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { requestAuthenticatedApi } from '../services/authService.js'
import { dashboardDoseData, dashboardRecordCounts, recentDoseActivity, weeklyDoseAdherence } from '../utils/reminderSchedule.js'

const sidebarItems = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Prescription Scan', path: '/prescription-scan', icon: ScanLine },
  { name: 'My Medicines', path: '/medicines', icon: Pill },
  { name: 'Reminders', path: '/reminders', icon: Bell },
  { name: 'AI Assistant', path: '/ai-assistant', icon: Bot },
  { name: 'Medical History', path: '/medical-history', icon: ClipboardList },
  { name: 'Profile', path: '/profile', icon: UserRound },
  { name: 'Settings', path: '/settings', icon: Settings },
]

function Brand() {
  return (
    <Link className="dash-brand" to="/" aria-label="MedSmart home">
      <span className="dash-brand-icon"><ShieldPlus size={22} strokeWidth={2.7} /></span>
      <span><b>Med</b><strong>Smart</strong></span>
    </Link>
  )
}

export function DashboardSidebar({ open, onClose, onLogout }) {
  return (
    <>
      {open && <button className="dash-scrim" type="button" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`dash-sidebar${open ? ' is-open' : ''}`}>
        <div className="dash-sidebar-top">
          <Brand />
          <button className="dash-close-sidebar" type="button" aria-label="Close navigation" onClick={onClose}><X size={20} /></button>
        </div>
        <nav className="dash-nav" aria-label="Dashboard navigation">
          {sidebarItems.map(({ name, path, icon: Icon }) => (
            <NavLink className={({ isActive }) => `dash-nav-item${isActive ? ' active' : ''}`} to={path} end key={name} onClick={onClose}>
              <Icon size={18} /><span>{name}</span>
            </NavLink>
          ))}
        </nav>
        <button className="dash-logout" type="button" onClick={onLogout}><LogOut size={18} /><span>Logout</span></button>
      </aside>
    </>
  )
}

export function DashboardHeader({ search, setSearch, user, onLogout }) {
  const [profileOpen, setProfileOpen] = useState(false)

  return (
    <header className="dash-header">
      <label className="dash-search">
        <Search size={17} aria-hidden="true" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search anything..." aria-label="Search medicines" />
      </label>
      <div className="dash-header-actions">
        <div className="dash-popover-wrap">
          <button className="dash-profile-button" type="button" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}>
            <span className="dash-avatar">{user.initials}</span><span className="profile-greeting">Hi, {user.firstName}</span><ChevronDown size={15} />
          </button>
          {profileOpen && <div className="dash-popover profile-popover">
            <NavLink to="/profile" onClick={() => setProfileOpen(false)}><UserRound size={16} /> Profile</NavLink>
            <NavLink to="/settings" onClick={() => setProfileOpen(false)}><Settings size={16} /> Settings</NavLink>
            <button type="button" onClick={onLogout}><LogOut size={16} /> Logout</button>
          </div>}
        </div>
      </div>
    </header>
  )
}

function StatCard({ icon: Icon, value, label, tone }) {
  return (
    <article className="dash-stat-card">
      <span className={`stat-icon ${tone}`}><Icon size={19} strokeWidth={2.5} /></span>
      <span className="stat-copy"><strong>{value}</strong><small>{label}</small></span>
    </article>
  )
}

function WeeklyAdherenceChart({ days }) {
  const chartTop = 10
  const baseline = 105
  const maxBarHeight = baseline - chartTop
  const maxDailyCount = Math.max(1, ...days.map((day) => day.taken + day.missed))
  return (
    <div className="adherence-chart-wrap">
      <div className="adherence-legend" aria-hidden="true"><span><i className="taken-key" />Taken</span><span><i className="missed-key" />Missed</span></div>
      <svg className="adherence-chart" viewBox="0 0 350 137" role="img" aria-label="Taken and missed doses from Monday through Sunday of the current local week">
        <title>Current Monday through Sunday dose history</title>
        <line x1="12" x2="338" y1={baseline} y2={baseline} className="adherence-axis" />
        {days.map((day, index) => {
          const total = day.taken + day.missed
          const barHeight = (total / maxDailyCount) * maxBarHeight
          const takenHeight = total ? barHeight * (day.taken / total) : 0
          const missedHeight = barHeight - takenHeight
          const x = 25 + index * 46
          return <g key={day.date}>
            <title>{day.date}: {day.taken} Taken, {day.missed} Missed</title>
            {takenHeight > 0 && <rect className="adherence-bar-taken" x={x} y={baseline - takenHeight} width="18" height={takenHeight} rx="3" />}
            {missedHeight > 0 && <rect className="adherence-bar-missed" x={x} y={baseline - barHeight} width="18" height={missedHeight} rx="3" />}
            <text className="adherence-day-total" x={x + 9} y={Math.max(8, baseline - barHeight - 4)} textAnchor="middle">{total || ''}</text>
            <text className="adherence-day-label" x={x + 9} y="126" textAnchor="middle">{day.label}</text>
          </g>
        })}
      </svg>
    </div>
  )
}

function Dashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const [account, setAccount] = useState(() => getDemoSessionUser())
  const displayName = account?.fullName || 'Account'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notice, setNotice] = useState(location.state?.message || '')
  const [profileLoading, setProfileLoading] = useState(true)
  const [dashboardData, setDashboardData] = useState(null)
  const [dataLoading, setDataLoading] = useState(true)
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    let active = true
    requestAuthenticatedApi('/api/profile')
      .then(({ user }) => {
        if (active) setAccount(createApiUserSession(user))
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Your login is missing or expired. Please log in again.' } })
          return
        }
        setNotice(`${error.message || 'Could not load your profile.'} The greeting may be incomplete.`)
      })
      .finally(() => {
        if (active) setProfileLoading(false)
      })
    return () => { active = false }
  }, [navigate])

  useEffect(() => {
    let active = true
    Promise.all([
      requestAuthenticatedApi('/api/medicines'),
      requestAuthenticatedApi('/api/reminders'),
      requestAuthenticatedApi('/api/medical-history'),
    ])
      .then(([medicineResult, reminderResult, recordResult]) => {
        if (active) setDashboardData({
          medicines: Array.isArray(medicineResult.medicines) ? medicineResult.medicines : [],
          reminders: Array.isArray(reminderResult.reminders) ? reminderResult.reminders : [],
          records: Array.isArray(recordResult.records) ? recordResult.records : [],
        })
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Your login is missing or expired. Please log in again.' } })
          return
        }
        setDataError(error.message || 'Dashboard data could not be loaded.')
      })
      .finally(() => {
        if (active) setDataLoading(false)
      })
    return () => { active = false }
  }, [navigate])

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  const medicines = dashboardData?.medicines || []
  const reminders = dashboardData?.reminders || []
  const today = new Date()
  const { todayDoses, upcomingToday, nextDose } = dashboardDoseData(medicines, reminders, today)
  const adherence = weeklyDoseAdherence(reminders, today)
  const activity = recentDoseActivity(reminders)
  const recordCounts = dashboardRecordCounts(medicines, dashboardData?.records)
  const stats = [
    { icon: Pill, value: recordCounts.totalMedicines, label: 'Total Medicines', tone: 'blue' },
    { icon: HeartPulse, value: recordCounts.activeMedicines, label: 'Active Medicines', tone: 'green' },
    { icon: CalendarClock, value: upcomingToday.length, label: 'Upcoming Doses Today', tone: 'pink' },
  ]
  const medicineLabel = (dose) => `${dose.medicineName}${dose.strength ? ` ${dose.strength}` : ''}`
  const timeLabel = (dose) => dose.dueAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const dateLabel = (date) => new Date(`${date}T00:00:00`).toLocaleDateString([], { month: 'short', day: 'numeric' })

  return (
    <main className="dashboard-page">
      <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} />
      <section className="dashboard-main">
        <DashboardHeader search={search} setSearch={setSearch} user={{ fullName: displayName, firstName, initials }} onLogout={logout} />
        <div className="dashboard-content">
          <div className="dashboard-welcome">
            <button className="mobile-menu-button" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button>
            <div><h1>Good Morning, {displayName}! <span aria-hidden="true">👋</span></h1><p>{profileLoading ? 'Loading your account profile…' : 'Take care of your health today.'}</p></div>
            <Link className="add-medicine-button" to="/medicines"><Plus size={18} /> Add Medicine</Link>
          </div>
          {notice && <div className="dashboard-notice" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16} /></button></div>}
          {dataError && <div className="dashboard-notice" role="alert"><span>{dataError}</span><button type="button" aria-label="Dismiss message" onClick={() => setDataError('')}><X size={16} /></button></div>}
          <section className="stats-grid" aria-label="Account statistics" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}>
            {stats.map((stat) => <StatCard key={stat.label} {...stat} value={dataLoading ? '…' : dataError ? 'Not available' : stat.value ?? 'Not available'} />)}
          </section>

          <section className="dashboard-middle-grid">
            <article className="dashboard-card next-medicine-card">
              <div className="card-heading"><h2>Next Medicine</h2><span className="card-heading-icon"><CalendarClock size={17} /></span></div>
              {dataLoading ? <div className="all-done-state"><strong>Loading today’s schedule…</strong></div>
                : dataError ? <div className="all-done-state"><strong>Schedule not available</strong><small>Try again after your account data loads.</small></div>
                  : nextDose ? <div className="next-dose-content"><div className="next-medicine-details"><span className="medicine-pill-icon"><Pill size={18} /></span><span className="medicine-description"><strong>{medicineLabel(nextDose)}</strong><span>{nextDose.dosage}</span></span></div><span className="dose-time">Today · {timeLabel(nextDose)}</span></div>
                    : <div className="all-done-state"><span><Clock3 size={22} /></span><strong>No upcoming doses today</strong><small>{todayDoses.length ? 'All scheduled doses are completed or have passed.' : 'No valid medicine schedules are set for today.'}</small><Link to="/reminders">View Reminders</Link>{!todayDoses.length && <Link to="/medicines">Manage Medicines</Link>}</div>}
            </article>

            <article className="dashboard-card schedule-card">
              <div className="card-heading"><h2>Today’s Schedule</h2><Link className="view-all-button" to="/reminders">View All</Link></div>
              <div className="schedule-list">
                {dataLoading ? <p className="empty-search" role="status">Loading today’s doses…</p>
                  : dataError ? <p className="empty-search" role="alert">Today’s schedule is not available.</p>
                    : todayDoses.length ? todayDoses.map((dose) => {
                      const status = dose.record?.status === 'Taken' ? 'Taken' : dose.record?.status === 'Missed' ? 'Missed' : dose.dueAt <= today ? 'Overdue' : 'Upcoming'
                      return <div className="schedule-row" key={dose.id}><span className={`schedule-icon${status === 'Taken' ? ' taken' : ''}`}><Pill size={14} /></span><span className="schedule-medicine"><strong>{medicineLabel(dose)}</strong><small>{timeLabel(dose)}</small></span><span className={`schedule-status ${status.toLowerCase()}`}>{status}</span></div>
                    }) : <p className="empty-search">No valid medicine doses are scheduled for today.</p>}
              </div>
            </article>
          </section>

          <section className="dashboard-bottom-grid">
            <article className="dashboard-card adherence-card">
              <div className="card-heading"><h2>Weekly Adherence</h2><span className="adherence-badge">{adherence.available ? `${adherence.percentage}%` : 'Not available'}</span></div>
              <div className="adherence-summary">{dataLoading ? <p className="empty-search">Loading dose history…</p>
                : dataError ? <p className="empty-search">Adherence is not available.</p>
                  : <>{adherence.available ? <div className="adherence-totals"><strong>{adherence.taken} Taken · {adherence.missed} Missed</strong><span>{adherence.taken}/{adherence.denominator} doses</span></div>
                    : <div className="adherence-empty"><strong>No recorded dose history this week</strong><p>Persisted Taken and Missed doses will appear here as they are recorded.</p></div>}
                    <WeeklyAdherenceChart days={adherence.days} />
                    {adherence.available && <p>{adherence.percentage}% adherence across {adherence.denominator} persisted dose statuses for the current Monday–Sunday local week ({dateLabel(adherence.start)}–{dateLabel(adherence.end)}).</p>}</>}</div>
            </article>

            <article className="dashboard-card activity-card">
              <div className="card-heading"><h2>Recent Activity</h2><span className="activity-live-dot" /></div>
              <div className="activity-list">
                {dataLoading ? <p className="empty-search" role="status">Loading recorded dose activity…</p>
                  : dataError ? <p className="empty-search" role="alert">Dose activity is not available.</p>
                    : activity.length ? activity.map((entry) => <div className="activity-row" key={entry.id}>
                      <span className={`activity-icon ${entry.status === 'Taken' ? 'taken' : 'skipped'}`}>{entry.status === 'Taken' ? <Clock3 size={17} /> : <X size={17} />}</span>
                      <span><strong>{entry.title} · {entry.status}</strong><small>{dateLabel(entry.date)} · {entry.time}</small></span>
                    </div>)
                      : <p className="empty-search">No dose statuses have been recorded yet.</p>}
              </div>
            </article>
          </section>
          <p className="dashboard-footnote">Dose schedules use your local date and time. Weekly adherence runs Monday through Sunday of the current local week.</p>
        </div>
      </section>
    </main>
  )
}

export default Dashboard
