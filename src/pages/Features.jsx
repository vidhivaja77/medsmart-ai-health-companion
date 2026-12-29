import { Link } from 'react-router-dom'
import { Bell, Bot, ClipboardList, HeartPulse, LockKeyhole, Pill, ScanLine, Settings, ShieldPlus, UserRound } from 'lucide-react'
import './Features.css'

const features = [
  { title: 'Prescription Scan', description: 'Upload a JPG, PNG, or PDF, review printed-image OCR suggestions, and choose which medicines to save.', icon: ScanLine, tone: 'blue', to: '/prescription-scan' },
  { title: 'My Medicines', description: 'View and manage saved medicines, dosage, frequency, and schedule details.', icon: Pill, tone: 'mint', to: '/medicines' },
  { title: 'Reminders', description: 'Review saved medicine schedules and record dose statuses for your account.', icon: Bell, tone: 'pink', to: '/reminders' },
  { title: 'AI Health Assistant', description: 'Send health-related questions to the assistant service and receive informational responses.', icon: Bot, tone: 'gold', to: '/ai-assistant' },
  { title: 'Medical History', description: 'Review saved medicine and dose records, then download or print a report.', icon: ClipboardList, tone: 'lavender', to: '/medical-history' },
  { title: 'Profile', description: 'Manage personal information, medical details, and emergency contacts.', icon: UserRound, tone: 'blue', to: '/profile' },
  { title: 'Settings', description: 'Manage your appearance and supported language preferences.', icon: Settings, tone: 'pink', to: '/settings' },
  { title: 'Security & Privacy', description: 'Review how account data and uploaded prescriptions are handled by this project.', icon: LockKeyhole, tone: 'mint', to: '#privacy' },
]

export function FeaturesNavbar({ activeItem = 'features' }) {
  return <header className="features-navbar">
    <Link className="features-brand" to="/" aria-label="MedSmart home"><span><ShieldPlus size={22} strokeWidth={2.7} /></span><strong>MedSmart</strong></Link>
    <nav aria-label="Main navigation">
      <Link className={activeItem === 'home' ? 'active' : ''} to="/">Home</Link>
      <Link className={activeItem === 'features' ? 'active' : ''} to="/features" aria-current={activeItem === 'features' ? 'page' : undefined}>Features</Link>
      <Link className={activeItem === 'how-it-works' ? 'active' : ''} to="/how-it-works" aria-current={activeItem === 'how-it-works' ? 'page' : undefined}>How It Works</Link>
      <Link className={activeItem === 'about' ? 'active' : ''} to="/about" aria-current={activeItem === 'about' ? 'page' : undefined}>About</Link>
      <Link className={activeItem === 'contact' ? 'active' : ''} to="/contact" aria-current={activeItem === 'contact' ? 'page' : undefined}>Contact</Link>
    </nav>
    <div className="features-nav-actions"><Link className="features-login" to="/login">Login</Link><Link className="features-get-started" to="/signup">Get Started</Link></div>
  </header>
}

function Features({ embedded = false }) {
  const Root = embedded ? 'section' : 'main'
  return <Root className={`features-page${embedded ? ' landing-embedded-section' : ''}`}>
    {!embedded && <FeaturesNavbar />}
    <div className="features-content">
      <section className="features-hero" aria-labelledby="features-title">
        <span className="features-eyebrow"><HeartPulse size={14} /> Everything You Need in One Place</span>
        <h1 id="features-title">Explore Our <span>Features</span></h1>
        <p>MedSmart makes it easy to manage your health with smart, simple and personalized tools.</p>
      </section>
      <section className="features-grid" aria-label="MedSmart features">
        {features.map(({ title, description, icon: Icon, tone, to }) => {
          const Card = to !== '#privacy' ? Link : 'article'
          return <Card className={`features-card ${tone}`} key={title} {...(to !== '#privacy' ? { to } : {})} aria-label={to !== '#privacy' ? `Open ${title}` : undefined}>
          <span className="features-card-icon"><Icon size={39} strokeWidth={1.9} /></span>
          <h2>{title}</h2>
          <p>{description}</p>
          </Card>
        })}
      </section>
    </div>
  </Root>
}

export default Features
