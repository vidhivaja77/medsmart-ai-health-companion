import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bug, Check, ChevronDown, CircleHelp, Heart, Mail, MessageSquareText, Send, ShieldAlert, Tag, UserRound, X } from 'lucide-react'
import { FeaturesNavbar } from './Features.jsx'
import { requestOptionalAuthenticatedApi } from '../services/authService.js'
import doctorImage from '../assets/illustrations/doctor-cta.png'
import robotImage from '../assets/illustrations/ai-robot.png'
import './Contact.css'

const categories = ['Feedback', 'Bug Report', 'Feature Request', 'General Question']

const faqItems = [
  { question: 'How do I add a medicine?', answer: <>Open <Link to="/medicines">My Medicines</Link> and choose <strong>Add Medicine</strong> to enter details and schedule information. You can also review OCR suggestions on <Link to="/prescription-scan">Prescription Scan</Link> before choosing which medicines to save.</> },
  { question: 'How do I set a reminder?', answer: <>Add or edit a medicine schedule in <Link to="/medicines">My Medicines</Link>, then review the schedule and record dose statuses on <Link to="/reminders">Reminders</Link>. Background reminders are not supported.</> },
  { question: 'Can I scan a prescription?', answer: <>The page accepts JPG, JPEG, PNG, and PDF files up to 5 MB. Clear printed English text in images is processed locally with OCR; handwriting may be unclear, and PDF text is not OCR-processed. Review every suggestion manually before saving. See <Link to="/prescription-scan">Prescription Scan</Link>.</> },
  { question: 'Is my data safe and private?', answer: <>Feedback submitted here is stored by the MedSmart backend, and linked to your account when you are signed in. This project is not a production healthcare service; avoid sending sensitive health information.</> },
]

function Contact({ embedded = false }) {
  const formRef = useRef(null)
  const categoryRef = useRef(null)
  const faqRef = useRef(null)
  const submittingRef = useRef(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [openFaqs, setOpenFaqs] = useState([])

  const errors = {
    name: !name.trim() ? 'Enter your name.' : '',
    email: !email.trim() ? 'Enter your email address.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Enter a valid email address.' : '',
    category: !category ? 'Choose a category.' : '',
    message: !message.trim() ? 'Enter a message.' : '',
  }

  function goToForm(nextCategory) {
    setCategory(nextCategory)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => categoryRef.current?.focus(), 250)
  }

  function goToFaq() {
    faqRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => faqRef.current?.querySelector('button')?.focus(), 250)
  }

  async function submitForm(event) {
    event.preventDefault()
    if (submittingRef.current) return
    setAttempted(true)
    setFeedback(null)
    if (Object.values(errors).some(Boolean)) return

    submittingRef.current = true
    setSubmitting(true)
    try {
      const result = await requestOptionalAuthenticatedApi('/api/feedback', {
        method: 'POST',
        body: { name, email, category, message },
      })
      setName('')
      setEmail('')
      setCategory('')
      setMessage('')
      setAttempted(false)
      setFeedback({ type: 'success', text: result.message || 'Your feedback was saved. It has not been emailed to a support team.' })
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Your message could not be saved. Please try again.' })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  function update(setter) {
    return (event) => {
      setter(event.target.value)
      setFeedback(null)
    }
  }

  function toggleFaq(index) {
    setOpenFaqs((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])
  }

  function toggleAllFaqs() {
    setOpenFaqs((current) => current.length === faqItems.length ? [] : faqItems.map((_, index) => index))
  }

  const Root = embedded ? 'section' : 'main'
  return <Root id={embedded ? 'contact' : undefined} className={`contact-page${embedded ? ' landing-embedded-section' : ''}`}>
    {!embedded && <FeaturesNavbar activeItem="contact" />}
    <div className="contact-content">
      <section className="contact-hero" aria-labelledby="contact-title">
        <div className="contact-hero-copy"><span className="contact-eyebrow"><Mail size={15} fill="currentColor" /> Contact / Help</span><h1 id="contact-title">Help &amp; Feedback <span>Center</span></h1><p>Have a question, found a bug, or want to share a suggestion? We're here to listen and make MedSmart better for you.</p></div>
        <div className="contact-hero-art" aria-label="MedSmart doctor and AI assistant illustrations"><div className="contact-art-halo" /><div className="contact-feedback-note">Your<br />Feedback<br />Helps Us <Heart size={21} /></div><span className="contact-heart heart-a"><Heart fill="currentColor" /></span><span className="contact-heart heart-b"><Heart fill="currentColor" /></span><span className="contact-orbit" /><img className="contact-doctor-image" src={doctorImage} alt="Friendly female doctor holding a clipboard" /><img className="contact-robot-image" src={robotImage} alt="Friendly blue-and-white AI assistant robot" /></div>
      </section>

      <section className="contact-actions" aria-label="Contact options">
        <button className="contact-action-card blue" type="button" onClick={() => goToForm('Feedback')}><span className="contact-action-icon"><MessageSquareText size={31} /></span><span className="contact-action-copy"><strong>Send Feedback</strong><small>Share your thoughts, ideas or suggestions to help us improve.</small></span><span className="contact-action-arrow"><ArrowRight size={21} /></span></button>
        <button className="contact-action-card pink" type="button" onClick={() => goToForm('Bug Report')}><span className="contact-action-icon"><Bug size={31} /></span><span className="contact-action-copy"><strong>Report a Problem</strong><small>Facing an issue? Let us know and we'll work to fix it.</small></span><span className="contact-action-arrow"><ArrowRight size={21} /></span></button>
        <button className="contact-action-card lavender" type="button" onClick={goToFaq}><span className="contact-action-icon"><CircleHelp size={34} /></span><span className="contact-action-copy"><strong>Help &amp; FAQs</strong><small>Find answers to common questions about MedSmart.</small></span><span className="contact-action-arrow"><ArrowRight size={21} /></span></button>
      </section>

      <section className="contact-main-grid">
        <section className="contact-form-panel" ref={formRef} aria-labelledby="contact-form-title">
          <header className="contact-panel-heading"><span className="contact-panel-icon"><Send size={25} /></span><div><h2 id="contact-form-title">Send Us a Message</h2><p>Fill out the form below. We’ll save your message for feedback review.</p></div></header>
          {feedback && <p className={`contact-form-feedback ${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.type === 'success' ? <Check size={16} /> : <ShieldAlert size={16} />}{feedback.text}<button type="button" aria-label="Dismiss message" onClick={() => setFeedback(null)}><X size={15} /></button></p>}
          <form className="contact-form" onSubmit={submitForm} noValidate>
            <label>Your Name<span className="contact-field"><UserRound size={16} /><input autoComplete="name" value={name} onChange={update(setName)} onBlur={() => setAttempted(true)} placeholder="Enter your name" aria-invalid={Boolean(attempted && errors.name)} aria-describedby={attempted && errors.name ? 'contact-name-error' : undefined} /></span>{attempted && errors.name && <small className="contact-field-error" id="contact-name-error">{errors.name}</small>}</label>
            <label>Your Email<span className="contact-field"><Mail size={16} /><input type="email" autoComplete="email" value={email} onChange={update(setEmail)} onBlur={() => setAttempted(true)} placeholder="Enter your email" aria-invalid={Boolean(attempted && errors.email)} aria-describedby={attempted && errors.email ? 'contact-email-error' : undefined} /></span>{attempted && errors.email && <small className="contact-field-error" id="contact-email-error">{errors.email}</small>}</label>
            <label>Category<span className="contact-field"><Tag size={16} /><select ref={categoryRef} value={category} onChange={update(setCategory)} onBlur={() => setAttempted(true)} aria-invalid={Boolean(attempted && errors.category)} aria-describedby={attempted && errors.category ? 'contact-category-error' : undefined}><option value="">Select a category</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select><ChevronDown className="contact-select-chevron" size={16} /></span>{attempted && errors.category && <small className="contact-field-error" id="contact-category-error">{errors.category}</small>}</label>
            <label className="contact-message-label">Message<span className="contact-field contact-message-field"><MessageSquareText size={16} /><textarea value={message} onChange={update(setMessage)} onBlur={() => setAttempted(true)} maxLength={3000} placeholder="Type your message here…" aria-invalid={Boolean(attempted && errors.message)} aria-describedby={attempted && errors.message ? 'contact-message-error' : 'contact-message-help'} /></span>{attempted && errors.message ? <small className="contact-field-error" id="contact-message-error">{errors.message}</small> : <small className="contact-field-help" id="contact-message-help">Please don't include real passwords or sensitive health information.</small>}</label>
            <button className="contact-submit" type="submit" disabled={submitting}>{submitting ? <><span className="contact-spinner" /> Saving…</> : <><Send size={17} /> Send Message</>}</button>
          </form>
          <p className="contact-storage-note">Messages are saved to MedSmart. They are not emailed to a support team.</p>
        </section>

        <section className="contact-faq-panel" ref={faqRef} aria-labelledby="contact-faq-title">
          <header className="contact-panel-heading contact-faq-heading"><span className="contact-panel-icon question-icon">?</span><div><h2 id="contact-faq-title">Frequently Asked Questions</h2><p>Quick answers to the most common questions.</p></div><button className="contact-view-all" type="button" onClick={toggleAllFaqs}>{openFaqs.length === faqItems.length ? 'Collapse All' : 'View All'} <ArrowRight size={13} /></button></header>
          <div className="contact-faq-list">{faqItems.map(({ question, answer }, index) => <article className={`contact-faq-item${openFaqs.includes(index) ? ' open' : ''}`} key={question}><h3><button type="button" aria-expanded={openFaqs.includes(index)} aria-controls={`contact-faq-answer-${index}`} onClick={() => toggleFaq(index)}><span>{index + 1}. {question}</span><ChevronDown size={18} /></button></h3>{openFaqs.includes(index) && <div className="contact-faq-answer" id={`contact-faq-answer-${index}`}>{answer}</div>}</article>)}</div>
        </section>
      </section>

    </div>
  </Root>
}

export default Contact
