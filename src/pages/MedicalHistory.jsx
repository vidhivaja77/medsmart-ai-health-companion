import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, CalendarRange, ChevronRight, Clock3, Download, FileText, Pill, Printer, ShieldAlert, ShieldPlus, UserRound } from 'lucide-react'
import { DashboardHeader, DashboardSidebar } from './Dashboard.jsx'
import { clearDemoSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { requestAuthenticatedApi } from '../services/authService.js'
import { doseHistoryReportRecord, filterReportRecords, prescriptionReportRecord } from '../utils/medicalHistoryReport.js'
import './MedicalHistory.css'

const reportTabs = [
  { id: 'complete', label: 'Complete Report', icon: FileText },
  { id: 'prescriptions', label: 'Prescriptions', icon: FileText },
  { id: 'medicines', label: 'Medicine History', icon: Pill },
  { id: 'doses', label: 'Dose History', icon: Clock3 },
]

const rangeOptions = [
  { value: '30days', label: 'Last 30 Days', months: 0 },
  { value: '6months', label: 'Last 6 Months', months: 6 },
  { value: '12months', label: 'Last 12 Months', months: 12 },
  { value: 'all', label: 'All Available Records', months: null },
]

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateFromValue(value) {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day)
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function formatDate(value, options = { year: 'numeric', month: 'short', day: 'numeric' }) {
  const date = dateFromValue(value)
  return date ? date.toLocaleDateString(undefined, options) : 'Not recorded'
}

function getPeriod(range, now) {
  const option = rangeOptions.find((item) => item.value === range) || rangeOptions[1]
  if (option.months === null) return { start: null, end: dateKey(now), label: 'All available records' }
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (option.months === 0) start.setDate(start.getDate() - 30)
  else start.setMonth(start.getMonth() - option.months)
  return { start: dateKey(start), end: dateKey(now), label: `${formatDate(dateKey(start))} – ${formatDate(dateKey(now))}` }
}

function medicineInPeriod(medicine, period) {
  if (!period.start) return true
  const startDate = medicine.startDate || null
  const endDate = medicine.endDate || null
  const savedDateValue = medicine.createdAt || medicine.savedAt
  const savedDate = savedDateValue ? dateKey(new Date(savedDateValue)) : null
  if (startDate && endDate) return startDate <= period.end && endDate >= period.start
  const datedValue = startDate || savedDate
  return !datedValue || datedValue >= period.start && datedValue <= period.end || Boolean(startDate && startDate <= period.end && !endDate)
}

function SummaryCard({ icon: Icon, label, value, detail, tone }) {
  return <article className="history-summary-card"><span className={`history-summary-icon ${tone}`}><Icon size={21} /></span><div><small>{label}</small><strong>{value}</strong>{detail && <span>{detail}</span>}</div></article>
}

function SectionTitle({ icon: Icon, children }) {
  return <h2 className="history-section-title"><Icon size={17} />{children}</h2>
}

function EmptyReport({ children }) {
  return <div className="history-empty-state"><span><FileText size={19} /></span><p>{children}</p></div>
}

function MedicalHistory() {
  const navigate = useNavigate()
  const account = getDemoSessionUser()
  const displayName = account?.fullName || 'Account'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [tab, setTab] = useState('complete')
  const [range, setRange] = useState('6months')
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [feedbackError, setFeedbackError] = useState(false)
  const [selectedPrescription, setSelectedPrescription] = useState(null)
  const [medicines, setMedicines] = useState([])
  const [doseHistory, setDoseHistory] = useState([])
  const [prescriptions, setPrescriptions] = useState([])
  const [dataLoading, setDataLoading] = useState(true)
  const [dataError, setDataError] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([
      requestAuthenticatedApi('/api/medicines'),
      requestAuthenticatedApi('/api/prescriptions'),
      requestAuthenticatedApi('/api/reminders'),
    ]).then(([medicineResult, prescriptionResult, reminderResult]) => {
      if (!active) return
      setMedicines(medicineResult.medicines || [])
      setPrescriptions((prescriptionResult.prescriptions || []).map(prescriptionReportRecord))
      setDoseHistory((reminderResult.reminders || [])
        .filter((event) => ['Taken', 'Missed'].includes(event.status))
        .map(doseHistoryReportRecord))
    }).catch((error) => {
      if (!active) return
      if (error.status === 401) {
        clearDemoSession()
        navigate('/login', { replace: true, state: { message: 'Your login is missing or expired. Please log in again.' } })
        return
      }
      setDataError(error.message || 'Medical history could not be loaded.')
    }).finally(() => {
      if (active) setDataLoading(false)
    })
    return () => { active = false }
  }, [navigate])
  const now = new Date()
  const period = getPeriod(range, now)
  const visiblePrescriptions = filterReportRecords(prescriptions, period)
  const visibleMedicines = medicines.filter((medicine) => medicineInPeriod(medicine, period))
  const visibleDoses = filterReportRecords(doseHistory, period)
  const takenCount = visibleDoses.filter((event) => event.status === 'Taken').length
  const hasDoseHistory = visibleDoses.length > 0
  const hasReportRecords = visibleMedicines.length > 0 || visibleDoses.length > 0 || visiblePrescriptions.length > 0
  const query = search.trim().toLowerCase()
  const searchedMedicines = visibleMedicines.filter((medicine) => !query || `${medicine.name} ${medicine.strength} ${medicine.dosage} ${medicine.frequency} ${medicine.status}`.toLowerCase().includes(query))
  const searchedDoses = visibleDoses.filter((event) => !query || `${event.medicineName} ${event.dosage} ${event.time} ${event.status}`.toLowerCase().includes(query))

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  function reportFeedback(message, isError = false) {
    setFeedback(message)
    setFeedbackError(isError)
  }

  function printReport() {
    if (!hasReportRecords) {
      reportFeedback('There are no medicine or dose records to print yet.', true)
      return
    }
    setFeedback('Opening your print dialog…')
    setFeedbackError(false)
    window.print()
  }

  async function downloadPdf() {
    if (!hasReportRecords) {
      reportFeedback('There are no medicine or dose records to export yet.', true)
      return
    }
    setIsGeneratingPdf(true)
    reportFeedback('Preparing your PDF report…')
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 30))
      const [pdfModule, tableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
      const PdfConstructor = pdfModule.jsPDF || pdfModule.default?.jsPDF
      const autoTable = tableModule.default
      if (!PdfConstructor || typeof autoTable !== 'function') throw new Error('PDF tools could not be loaded.')
      const document = new PdfConstructor({ unit: 'pt', format: 'a4' })
      const pageWidth = document.internal.pageSize.getWidth()
      const margin = 42
      let y = 48

      document.setFillColor(30, 121, 225)
      document.roundedRect(margin, y - 15, 28, 28, 7, 7, 'F')
      document.setTextColor(255, 255, 255)
      document.setFont('helvetica', 'bold')
      document.setFontSize(16)
      document.text('+', margin + 9, y + 5)
      document.setTextColor(22, 43, 75)
      document.setFontSize(14)
      document.text('MedSmart', margin + 37, y + 3)
      document.setFontSize(9)
      document.setFont('helvetica', 'normal')
      document.setTextColor(99, 117, 142)
      document.text(`Generated ${formatDate(dateKey(now))}`, pageWidth - margin, y + 3, { align: 'right' })
      y += 32
      document.setTextColor(19, 39, 70)
      document.setFont('helvetica', 'bold')
      document.setFontSize(19)
      document.text('Medical History Report', margin, y)
      y += 17
      document.setFont('helvetica', 'normal')
      document.setFontSize(10)
      document.setTextColor(95, 114, 140)
      document.text('Your Personal Health Summary', margin, y)
      y += 17
      document.text(`Report period: ${period.label}`, margin, y)
      y += 24

      const tableOptions = {
        theme: 'grid',
        margin: { left: margin, right: margin },
        styles: { font: 'helvetica', fontSize: 8, cellPadding: 5, textColor: [38, 58, 86], lineColor: [219, 229, 240], lineWidth: 0.5, overflow: 'linebreak' },
        headStyles: { fillColor: [234, 243, 254], textColor: [25, 59, 102], fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [249, 251, 254] },
        rowPageBreak: 'avoid',
      }

      document.setFont('helvetica', 'bold')
      document.setFontSize(11)
      document.setTextColor(25, 56, 94)
      document.text('Patient Information', margin, y)
      autoTable(document, { ...tableOptions, startY: y + 7, head: [['Name', 'Email']], body: [[displayName, account?.email || 'Not provided']] })
      y = document.lastAutoTable.finalY + 18

      document.setFont('helvetica', 'bold')
      document.setFontSize(11)
      document.setTextColor(25, 56, 94)
      document.text('Summary', margin, y)
      const summaryRows = [['Total prescriptions', String(visiblePrescriptions.length)], ['Total medicines', String(visibleMedicines.length)]]
      if (hasDoseHistory) summaryRows.push(['Doses recorded as taken', String(takenCount)])
      autoTable(document, { ...tableOptions, startY: y + 7, head: [['Measure', 'Value']], body: summaryRows })
      y = document.lastAutoTable.finalY + 18

      document.setFont('helvetica', 'bold')
      document.setFontSize(11)
      document.setTextColor(25, 56, 94)
      document.text('Prescription History', margin, y)
      const prescriptionRows = visiblePrescriptions.map((item) => [formatDate(item.date), item.name, String(item.medicines?.length || 0), item.notes || 'Not recorded'])
      autoTable(document, { ...tableOptions, startY: y + 7, head: [['Date', 'Prescription', 'Medicines', 'Notes']], body: prescriptionRows.length ? prescriptionRows : [['—', 'No prescription records available', '—', 'Not recorded']] })
      y = document.lastAutoTable.finalY + 18

      document.setFont('helvetica', 'bold')
      document.setFontSize(11)
      document.setTextColor(25, 56, 94)
      document.text('Medicine History', margin, y)
      const medicineRows = visibleMedicines.map((medicine) => [medicine.name, medicine.strength || 'Not recorded', medicine.dosage || 'Not recorded', medicine.frequency || 'Not recorded', formatDate(medicine.startDate || medicine.savedAt), formatDate(medicine.endDate), medicine.status === 'Completed' ? 'Completed' : 'Ongoing'])
      autoTable(document, { ...tableOptions, startY: y + 7, head: [['Medicine', 'Strength', 'Dosage', 'Frequency', 'Start', 'End', 'Status']], body: medicineRows.length ? medicineRows : [['No medicines in this period', '', '', '', '', '', '']] })
      y = document.lastAutoTable.finalY + 18

      document.setFont('helvetica', 'bold')
      document.setFontSize(11)
      document.setTextColor(25, 56, 94)
      document.text('Dose History', margin, y)
      const doseRows = visibleDoses.map((event) => [formatDate(event.date), event.medicineName || 'Medicine record', event.dosage || 'Not recorded', event.time || 'Not recorded', event.status || 'Recorded'])
      autoTable(document, { ...tableOptions, startY: y + 7, head: [['Date', 'Medicine', 'Dosage', 'Scheduled time', 'Status']], body: doseRows.length ? doseRows : [['—', 'No dose history available', '—', '—', '—']] })
      y = document.lastAutoTable.finalY + 18

      const notes = [
        'This report contains only the records currently available in MedSmart.',
        'This report is for personal reference and is not a medical diagnosis.',
        'Discuss medical decisions with a qualified healthcare professional.',
        'Prescription history includes files uploaded and saved to your account.',
        'Dose history includes only Taken and Missed statuses saved in your account.',
      ]
      if (y > document.internal.pageSize.getHeight() - 110) {
        document.addPage()
        y = margin
      }
      document.setFillColor(255, 249, 232)
      document.setDrawColor(239, 220, 169)
      document.roundedRect(margin, y, pageWidth - margin * 2, 78, 6, 6, 'FD')
      document.setTextColor(92, 75, 40)
      document.setFont('helvetica', 'bold')
      document.setFontSize(10)
      document.text('Important Notes', margin + 11, y + 17)
      document.setFont('helvetica', 'normal')
      document.setFontSize(8)
      notes.forEach((note, index) => document.text(`• ${note}`, margin + 11, y + 32 + index * 9, { maxWidth: pageWidth - margin * 2 - 22 }))

      document.save(`MedSmart-Medical-History-${dateKey(now)}.pdf`)
      reportFeedback('PDF report downloaded.')
    } catch (error) {
      reportFeedback(`Could not create the PDF report: ${error.message || 'unknown error'}`, true)
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  function renderPrescriptionHistory() {
    return <section className="history-section"><SectionTitle icon={FileText}>Prescription History</SectionTitle>{visiblePrescriptions.length ? <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Upload Date</th><th>Prescription File</th><th>Medicine Suggestions</th><th>Extraction</th><th>Action</th></tr></thead><tbody>{visiblePrescriptions.map((prescription) => <tr key={prescription.id}><td>{formatDate(prescription.date)}</td><td>{prescription.name}</td><td>{prescription.medicines.length}</td><td>{prescription.notes || 'Not recorded'}</td><td><button type="button" className="history-details-button" onClick={() => setSelectedPrescription(prescription)}>View Details <ChevronRight size={13} /></button></td></tr>)}</tbody></table></div> : <EmptyReport>{dataLoading ? 'Loading saved prescription records…' : dataError ? 'Prescription records could not be loaded.' : 'No prescription records are saved to this account for this period.'}</EmptyReport>}</section>
  }

  function renderMedicineHistory() {
    return <section className="history-section"><SectionTitle icon={Pill}>Medicine List</SectionTitle>{searchedMedicines.length ? <div className="history-table-wrap"><table className="history-table medicine-history-table"><thead><tr><th>Medicine Name</th><th>Strength</th><th>Dosage</th><th>Frequency</th><th>Start Date</th><th>End Date</th><th>Status</th></tr></thead><tbody>{searchedMedicines.map((medicine) => <tr key={medicine.id}><td>{medicine.name}</td><td>{medicine.strength || 'Not recorded'}</td><td>{medicine.dosage || 'Not recorded'}</td><td>{medicine.frequency || 'Not recorded'}</td><td>{medicine.startDate ? formatDate(medicine.startDate) : 'Not recorded'}</td><td>{formatDate(medicine.endDate)}</td><td><span className={`history-status ${medicine.status === 'Completed' ? 'completed' : ''}`}>{medicine.status === 'Completed' ? 'Completed' : 'Ongoing'}</span></td></tr>)}</tbody></table></div> : <EmptyReport>{dataLoading ? 'Loading saved medicines…' : medicines.length ? 'No medicines match the selected period or search.' : 'No saved medicines are available for this account.'}</EmptyReport>}</section>
  }

  function renderDoseHistory() {
    return <section className="history-section"><SectionTitle icon={Clock3}>Dose History</SectionTitle>{searchedDoses.length ? <div className="history-table-wrap"><table className="history-table"><thead><tr><th>Date</th><th>Medicine</th><th>Dosage</th><th>Scheduled Time</th><th>Status</th><th>Recorded At</th></tr></thead><tbody>{searchedDoses.map((event, index) => <tr key={`${event.id}-${event.recordedAt || index}`}><td>{formatDate(event.date)}</td><td>{event.medicineName || 'Medicine record'}</td><td>{event.dosage || 'Not recorded'}</td><td>{event.time || 'Not recorded'}</td><td><span className={`history-status ${event.status === 'Taken' ? '' : 'muted'}`}>{event.status}</span></td><td>{formatDate(event.recordedAt, { hour: '2-digit', minute: '2-digit', year: 'numeric', month: 'short', day: 'numeric' })}</td></tr>)}</tbody></table></div> : <EmptyReport>{dataLoading ? 'Loading saved dose history…' : dataError ? 'Dose history could not be loaded.' : doseHistory.length ? 'No dose events are recorded for this period.' : 'No Taken or Missed dose events have been recorded. Unrecorded doses are not inferred.'}</EmptyReport>}</section>
  }

  return (
    <main className="dashboard-page medical-history-page">
      <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} />
      <section className="dashboard-main">
        <DashboardHeader search={search} setSearch={setSearch} user={{ fullName: displayName, firstName, initials }} onLogout={logout} />
        <div className="medical-history-content">
          <div className="medical-history-heading"><button className="history-mobile-menu" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>☰</button><div className="medical-history-title"><h1>Medical History Report</h1><p>View and download your complete medical history report.</p></div><label className="history-range-control"><span>Date Range</span><span className="history-range-select"><CalendarRange size={15} /><select value={range} onChange={(event) => setRange(event.target.value)} aria-label="Report date range">{rangeOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}</select></span></label><div className="history-actions"><button className="history-print-button" type="button" onClick={printReport}><Printer size={17} />Print Report</button><button className="history-download-button" type="button" disabled={isGeneratingPdf} onClick={downloadPdf}>{isGeneratingPdf ? <span className="history-loader" /> : <Download size={17} />}{isGeneratingPdf ? 'Generating…' : 'Download PDF Report'}</button></div></div>

          {dataError && <div className="history-feedback error" role="alert"><span>{dataError}</span><button type="button" onClick={() => setDataError('')} aria-label="Dismiss message">×</button></div>}
          {feedback && <div className={`history-feedback${feedbackError ? ' error' : ''}`} role="status"><span>{feedback}</span><button type="button" onClick={() => setFeedback('')} aria-label="Dismiss message">×</button></div>}

          <div className="history-tabs" role="tablist" aria-label="Medical report sections">{reportTabs.map(({ id, label, icon: Icon }) => <button type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}><Icon size={16} />{label}</button>)}</div>

          <article className="medical-report-document">
            <header className="report-document-header"><div className="report-brand-block"><span className="report-brand-icon"><ShieldPlus size={23} /></span><strong>MedSmart</strong></div><div className="report-generated"><span>Generated on: {formatDate(dateKey(now), { year: 'numeric', month: 'short', day: 'numeric' })}</span><span>Date Range: {period.label}</span></div><h2>Medical History Report</h2><p>Your Personal Health Summary <span className="report-demo-tag">ACCOUNT DATA</span></p></header>

            {tab === 'complete' && <>
              <section className="history-section"><SectionTitle icon={UserRound}>Patient Information</SectionTitle><div className="patient-info-grid"><span>Name</span><strong>{displayName}</strong><span>Email</span><strong>{account?.email || 'Not provided'}</strong></div></section>
              <section className="history-section"><SectionTitle icon={FileText}>Summary</SectionTitle><div className="history-summary-grid"><SummaryCard icon={FileText} label="Total Prescriptions" value={dataLoading ? '…' : dataError ? '—' : visiblePrescriptions.length} detail="Saved prescription records" tone="blue" /><SummaryCard icon={Pill} label="Total Medicines" value={dataLoading ? '…' : dataError ? '—' : visibleMedicines.length} detail="Saved to your account" tone="pink" />{hasDoseHistory && <SummaryCard icon={CalendarDays} label="Doses Recorded as Taken" value={takenCount} detail={`of ${visibleDoses.length} recorded events`} tone="green" />}</div></section>
              {renderPrescriptionHistory()}
              {renderMedicineHistory()}
              {renderDoseHistory()}
            </>}
            {tab === 'prescriptions' && renderPrescriptionHistory()}
            {tab === 'medicines' && renderMedicineHistory()}
            {tab === 'doses' && renderDoseHistory()}

            <section className="history-important-notes"><h2><ShieldAlert size={16} />Important Notes</h2><ul><li>This report contains only records currently available in your account.</li><li>It is for personal reference only and is not a medical diagnosis.</li><li>Please consult a qualified healthcare professional for medical advice.</li><li>{visiblePrescriptions.length ? 'Saved prescription records are included.' : 'No prescription records are saved for this period.'} {hasDoseHistory ? 'Persisted Taken and Missed dose statuses are included.' : 'No Taken or Missed dose statuses are recorded for this period.'}</li><li>Only saved MongoDB records are included; no clinical findings are inferred.</li></ul></section>
            <footer className="report-footer">Generated by MedSmart · Account report · {period.label}</footer>
          </article>
        </div>
      </section>
      {selectedPrescription && <div className="history-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPrescription(null) }}><section className="history-detail-modal" role="dialog" aria-modal="true" aria-labelledby="prescription-detail-title"><div><div><span>PRESCRIPTION RECORD</span><h2 id="prescription-detail-title">{selectedPrescription.name}</h2></div><button type="button" onClick={() => setSelectedPrescription(null)} aria-label="Close details">×</button></div><p>Uploaded: {formatDate(selectedPrescription.date)}</p><p>Extraction status: {selectedPrescription.notes || 'Not recorded'}</p><h3>Medicine Suggestions / Results</h3>{selectedPrescription.medicines.length ? <ul>{selectedPrescription.medicines.map((medicine, index) => <li key={`${medicine.name}-${index}`}>{medicine.name || 'Name not identified'} · {medicine.strength || 'Strength not identified'} · {medicine.dosage || 'Dosage not identified'} · {medicine.frequency || 'Frequency not identified'}{medicine.duration ? ` · ${medicine.duration}` : ''}</li>)}</ul> : <p>No medicine suggestions were saved for this prescription.</p>}</section></div>}
    </main>
  )
}

export default MedicalHistory
