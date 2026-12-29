import { Activity, Bell, Bot, ClipboardList, Eye, Heart, HeartPulse, Pill, ShieldCheck, Smartphone, Target, Zap } from 'lucide-react'
import { FeaturesNavbar } from './Features.jsx'
import doctorImage from '../assets/illustrations/doctor-cta.png'
import robotImage from '../assets/illustrations/ai-robot.png'
import './About.css'

const principles = [
  { title: 'Our Mission', description: 'To make healthcare management simple, accessible, and personalized for everyone through smart technology.', icon: Target, tone: 'lavender' },
  { title: 'Our Vision', description: 'To be a trusted digital health companion that empowers people to take control of their health and live healthier lives.', icon: Eye, tone: 'blue' },
  { title: 'Our Values', description: 'We believe in simplicity, user privacy, reliability, and continuous innovation to create a better healthcare experience.', icon: Heart, tone: 'pink' },
]

const highlights = [
  { title: 'Easy to Use', description: 'Simple and intuitive interface for everyone.', icon: Zap, tone: 'blue' },
  { title: 'Account-Scoped Records', description: 'Medicine, prescription, and profile records are loaded for the signed-in account.', icon: ShieldCheck, tone: 'mint' },
  { title: 'Browser Based', description: 'Use MedSmart in a web browser without installing an app.', icon: Smartphone, tone: 'lavender' },
  { title: 'Smart Assistance', description: 'General informational support when the connected AI service is available.', icon: HeartPulse, tone: 'pink' },
]

function HeroFeaturePanel() {
  return <div className="about-feature-panel" aria-label="MedSmart tools">
    <div><Pill /><span>Medicines</span></div>
    <div><Bell /><span>Reminders</span></div>
    <div><ClipboardList /><span>Health Records</span></div>
    <div><Bot /><span>AI Assistant</span></div>
  </div>
}

function DashboardPreview() {
  return <div className="about-dashboard" aria-label="Illustration of the MedSmart dashboard">
    <div className="about-dashboard-sidebar"><strong><span><HeartPulse size={14} /></span> MedSmart</strong><b><Activity size={13} /> Dashboard</b><span><Pill size={13} /> Medicines</span><span><Bell size={13} /> Reminders</span><span><ClipboardList size={13} /> Health Records</span></div>
    <div className="about-dashboard-main"><h3>Health overview</h3><p>Your medicines and schedules in one place.</p><div className="about-dashboard-tiles"><div><Pill /><b>Medicines</b><small>Saved list</small></div><div><Bell /><b>Reminders</b><small>Dose schedule</small></div><div><ClipboardList /><b>Health Records</b><small>Personal report</small></div></div><div className="about-dashboard-bottom"><span /><span /><span /><span /><span /><span /></div></div>
  </div>
}

function About({ embedded = false }) {
  const Root = embedded ? 'section' : 'main'
  return <Root id={embedded ? 'about' : undefined} className={`about-page${embedded ? ' landing-embedded-section' : ''}`}>
    {!embedded && <FeaturesNavbar activeItem="about" />}
    <div className="about-content">
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero-copy"><span className="about-eyebrow"><Heart size={17} fill="currentColor" /> About MedSmart</span><h1 id="about-title">Making Healthcare <span>Simpler and</span> Smarter</h1><p>MedSmart is a browser-based health companion that helps you organize your medicines, reminders, and important health information in one simple and easy-to-use platform.</p></div>
        <div className="about-hero-art" aria-label="MedSmart doctor and assistant illustrations">
          <div className="about-art-halo" />
          <span className="about-heart heart-one"><Heart size={27} fill="currentColor" /></span><span className="about-heart heart-two"><Heart size={20} fill="currentColor" /></span><span className="about-heart heart-three"><Heart size={17} fill="currentColor" /></span>
          <HeroFeaturePanel />
          <img className="about-doctor-image" src={doctorImage} alt="Friendly female doctor in a white coat holding a clipboard" />
          <img className="about-robot-image" src={robotImage} alt="Friendly blue-and-white MedSmart assistant robot" />
          <span className="about-hand-note">Better Health<br />Everyday <Heart size={16} /></span>
          <span className="about-orbit" />
        </div>
      </section>
      <section className="about-principles" aria-label="Our mission, vision, and values">
        {principles.map(({ title, description, icon: Icon, tone }) => <article className={`about-principle ${tone}`} key={title}><span className="about-principle-icon"><Icon size={36} strokeWidth={2} /></span><div><h2>{title}</h2><p>{description}</p></div></article>)}
      </section>
      <section className="about-why" aria-labelledby="why-title">
        <div className="about-why-copy"><h2 id="why-title">Why Choose <span>MedSmart?</span></h2><p>We combine simplicity, useful tools, and user-focused design to give you a clear way to organize your health information.</p><div className="about-highlights">{highlights.map(({ title, description, icon: Icon, tone }) => <article className="about-highlight" key={title}><span className={`about-highlight-icon ${tone}`}><Icon size={24} strokeWidth={2.4} /></span><h3>{title}</h3><p>{description}</p></article>)}</div></div>
        <DashboardPreview />
      </section>
    </div>
  </Root>
}

export default About
