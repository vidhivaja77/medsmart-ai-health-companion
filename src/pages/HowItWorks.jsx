import { Link } from 'react-router-dom'
import { ArrowRight, HeartPulse, MoveRight } from 'lucide-react'
import { FeaturesNavbar } from './Features.jsx'
import accountGirl from '../assets/illustrations/account-girl.png'
import prescriptionScan from '../assets/illustrations/prescription-scan.png'
import calendarReminder from '../assets/illustrations/calendar-reminder.png'
import aiRobot from '../assets/illustrations/ai-robot.png'
import doctorCta from '../assets/illustrations/doctor-cta.png'
import './HowItWorks.css'

const steps = [
  { number: '1', title: 'Create an Account', description: 'Sign up and create your MedSmart account to get started.', image: accountGirl, alt: 'A woman using a laptop', tone: 'blue' },
  { number: '2', title: 'Add Your Information', description: 'Review printed-text OCR suggestions, confirm medicines, and manage your health details.', image: prescriptionScan, alt: 'A prescription sheet and scanning camera', tone: 'mint' },
  { number: '3', title: 'Stay on Track', description: 'View medicine schedules, mark doses, and keep your records organized.', image: calendarReminder, alt: 'A calendar with a bell and clock', tone: 'gold' },
  { number: '4', title: 'Get Support Anytime', description: 'Ask the AI assistant general health questions when its connected service is available.', image: aiRobot, alt: 'A friendly AI assistant robot with a chat bubble', tone: 'lavender' },
]

function HowItWorks({ embedded = false }) {
  const Root = embedded ? 'section' : 'main'
  return <Root id={embedded ? 'how-it-works' : undefined} className={`how-page${embedded ? ' landing-embedded-section' : ''}`}>
    {!embedded && <FeaturesNavbar activeItem="how-it-works" />}
    <div className="how-content">
      <section className="how-hero" aria-labelledby="how-page-title">
        <span className="how-eyebrow"><HeartPulse size={15} /> Simple Steps for a Healthier You</span>
        <h1 id="how-page-title">How <span>MedSmart</span> Works</h1>
        <p>Get started in a few simple steps and manage your health with smart, personalized tools.</p>
      </section>
      <section className="how-steps" aria-label="How to use MedSmart">
        {steps.map((step, index) => <article className={`how-step-card ${step.tone}`} key={step.number}>
          <span className="how-step-number">{step.number}</span>
          <div className="how-step-art"><img src={step.image} alt={step.alt} /></div>
          <div className="how-step-copy"><h2>{step.title}</h2><p>{step.description}</p></div>
          {index < steps.length - 1 && <span className="how-connector" aria-hidden="true"><MoveRight size={29} strokeWidth={1.6} /></span>}
        </article>)}
      </section>
      <section className="how-cta" aria-labelledby="how-cta-title">
        <img className="how-cta-doctor" src={doctorCta} alt="Friendly doctor holding a clipboard" />
        <div className="how-cta-copy"><h2 id="how-cta-title">Take Control of Your Health <span>Today</span></h2><p>Join MedSmart and organize your medicines, reminders, and health information.</p><Link to="/signup">Get Started <ArrowRight size={19} /></Link></div>
      </section>
      <p className="how-demo-note">MedSmart is a demo for health organization and informational use. It is not medical advice.</p>
    </div>
  </Root>
}

export default HowItWorks
