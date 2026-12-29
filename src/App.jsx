import {
  Bot,
  CalendarDays,
  ClipboardPlus,
  HeartPulse,
  MessageCircleHeart,
  Music2,
  ScanLine,
  ShieldPlus,
} from 'lucide-react'
import doctorHero from './assets/doctor-hero.png'
import './App.css'
import Login from './pages/Login.jsx'
import Signup from './pages/Signup.jsx'
import Dashboard from './pages/Dashboard.jsx'
import PrescriptionScan from './pages/PrescriptionScan.jsx'
import WorkspacePage from './pages/WorkspacePage.jsx'
import AiAssistant from './pages/AiAssistant.jsx'
import MedicalHistory from './pages/MedicalHistory.jsx'
import Profile from './pages/Profile.jsx'
import SettingsPage from './pages/Settings.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import Features from './pages/Features.jsx'
import HowItWorks from './pages/HowItWorks.jsx'
import About from './pages/About.jsx'
import Contact from './pages/Contact.jsx'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { getDemoSessionUser, hasDemoSession } from './utils/demoAuth.js'
import { applySavedUserPreferences } from './utils/userPreferences.js'

const featureItems = [
  { icon: ScanLine, label: <>AI Prescription<br />Scan &amp; Extract</> },
  { icon: ClipboardPlus, label: <>Smart Medicine<br />Reminders</> },
  { icon: Music2, label: <>Personalized<br />Health Insights</> },
  { icon: MessageCircleHeart, label: <>AI Health<br />Assistant</> },
]

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="MedSmart home">
      <span className="brand-mark"><ShieldPlus size={22} strokeWidth={2.6} /></span>
      <span><strong>Med</strong><b>Smart</b></span>
    </Link>
  )
}

function Navbar({ activePage = 'home' }) {
  const navLink = (page) => ({
    className: activePage === page ? 'active' : undefined,
    'aria-current': activePage === page ? 'page' : undefined,
  })

  return (
    <header className="navbar">
      <Brand />
      <nav className="nav-links" aria-label="Main navigation">
        <Link {...navLink('home')} to="/">Home</Link>
        <Link to="/features">Features</Link>
        <Link to="/how-it-works">How It Works</Link>
        <Link to="/about">About</Link>
        <Link to="/contact">Contact</Link>
      </nav>
      <div className="nav-actions">
        <Link {...navLink('login')} className={`button button-outline${activePage === 'login' ? ' active' : ''}`} to="/login">Login</Link>
        <Link {...navLink('signup')} className={`button button-primary${activePage === 'signup' ? ' active' : ''}`} to="/signup">Sign Up</Link>
      </div>
    </header>
  )
}

function PublicAuthRoute({ activePage, children }) {
  return (
    <div className="public-auth-shell">
      <Navbar activePage={activePage} />
      {children}
    </div>
  )
}

function FeatureStrip() {
  return (
    <div className="feature-strip" aria-label="MedSmart features">
      {featureItems.map(({ icon: Icon, label }) => (
        <div className="feature-item" key={Icon.displayName || Icon.name}>
          <span className="feature-icon"><Icon size={19} strokeWidth={2.5} /></span>
          <span className="feature-label">{label}</span>
        </div>
      ))}
    </div>
  )
}

function ProtectedRoute({ children }) {
  const location = useLocation()
  return hasDemoSession() ? children : <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} />
}

function UserPreferenceBootstrap() {
  const location = useLocation()
  useEffect(() => {
    applySavedUserPreferences(getDemoSessionUser()?.email)
  }, [location.pathname])
  return null
}

function App() {
  return (
    <>
    <UserPreferenceBootstrap />
    <Routes>
      <Route path="/" element={<main className="page-shell">
      <Navbar />
      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">
            <span>Your Personal</span>
            <span className="blue-text">AI-Powered</span>
            <span>Health Companion</span>
          </h1>
          <p>Track your medicines, get smart reminders, understand your prescriptions and stay healthier with the power of AI.</p>
          <div className="hero-actions">
            <Link className="button button-primary get-started" to="/signup">Get Started</Link>
          </div>
        </div>
        <div className="hero-art" aria-label="A doctor ready to help with your health">
          <div className="art-halo" />
          <span className="floating-icon heart"><HeartPulse size={26} /></span>
          <span className="floating-icon calendar"><CalendarDays size={23} /></span>
          <span className="floating-icon rx"><ClipboardPlus size={22} /></span>
          <span className="floating-icon bot"><Bot size={21} /></span>
          <img className="doctor-image" src={doctorHero} alt="Friendly female doctor holding a tablet" />
        </div>
      </section>
      <section className="landing-features-section" id="features" aria-label="Features">
        <FeatureStrip />
      </section>
      </main>} />
      <Route path="/features" element={<Features />} />
      <Route path="/how-it-works" element={<HowItWorks />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/login" element={<PublicAuthRoute activePage="login"><Login /></PublicAuthRoute>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/signup" element={<PublicAuthRoute activePage="signup"><Signup /></PublicAuthRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/prescription-scan" element={<ProtectedRoute><PrescriptionScan /></ProtectedRoute>} />
      <Route path="/medicines" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
      <Route path="/reminders" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>} />
      <Route path="/ai-assistant" element={<ProtectedRoute><AiAssistant /></ProtectedRoute>} />
      <Route path="/medical-history" element={<ProtectedRoute><MedicalHistory /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
    </Routes>
    </>
  )
}

export default App
