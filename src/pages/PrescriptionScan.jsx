import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Check,
  CloudUpload,
  Edit3,
  FileText,
  Menu,
  Pill,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react'
import { DashboardHeader, DashboardSidebar } from './Dashboard.jsx'
import { clearDemoSession, getDemoSessionUser } from '../utils/demoAuth.js'
import { requestAuthenticatedApi } from '../services/authService.js'
import './PrescriptionScan.css'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const supportedExtensions = ['.jpg', '.jpeg', '.png', '.pdf']

function isSupportedFile(file) {
  const extension = `.${file.name.split('.').pop()?.toLowerCase()}`
  const expectedTypes = { '.jpg': ['image/jpeg'], '.jpeg': ['image/jpeg'], '.png': ['image/png'], '.pdf': ['application/pdf', 'application/x-pdf'] }
  return supportedExtensions.includes(extension)
    && (!file.type || expectedTypes[extension]?.includes(file.type))
}

function isImageFile(file) {
  return ['.jpg', '.jpeg', '.png'].includes(`.${file.name.split('.').pop()?.toLowerCase()}`)
}

function isPdfFile(file) {
  return file.type === 'application/pdf' || file.type === 'application/x-pdf' || file.name.toLowerCase().endsWith('.pdf')
}

function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function MedicineEditModal({ medicine, onClose, onSave }) {
  const [draft, setDraft] = useState({
    name: medicine.name || '',
    strength: medicine.strength || '',
    dosage: medicine.dosage || '',
    frequency: medicine.frequency || '',
    duration: medicine.duration || '',
  })
  const [error, setError] = useState('')
  const [unreviewedFields, setUnreviewedFields] = useState(medicine.reviewFields || [])

  function updateField(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setUnreviewedFields((current) => current.filter((item) => item !== field))
  }

  function submit(event) {
    event.preventDefault()
    if (!draft.name.trim() || !draft.dosage.trim() || !draft.frequency.trim()) {
      setError('Enter a medicine name, dosage, and frequency. Leave uncertain details blank for manual verification.')
      return
    }
    onSave({ ...medicine, ...draft, name: draft.name.trim(), strength: draft.strength.trim(), dosage: draft.dosage.trim(), frequency: draft.frequency.trim(), duration: draft.duration.trim(), reviewFields: unreviewedFields })
  }

  return (
    <div className="scan-modal-shade" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="scan-modal" role="dialog" aria-modal="true" aria-labelledby="edit-medicine-heading">
        <div className="scan-modal-heading"><div><span>REVIEW DETAILS</span><h2 id="edit-medicine-heading">Edit medicine</h2></div><button type="button" className="scan-icon-button" aria-label="Close edit dialog" onClick={onClose}><X size={19} /></button></div>
        <form className="scan-edit-form" onSubmit={submit}>
          <label>Medicine name {unreviewedFields.includes('name') && <span>(check OCR)</span>}<input value={draft.name} onChange={(event) => updateField('name', event.target.value)} /></label>
          <label>Strength <span>{unreviewedFields.includes('strength') ? '(check OCR; optional)' : '(optional)'}</span><input value={draft.strength} onChange={(event) => updateField('strength', event.target.value)} /></label>
          <label>Dosage {unreviewedFields.includes('dosage') && <span>(check OCR)</span>}<input value={draft.dosage} onChange={(event) => updateField('dosage', event.target.value)} /></label>
          <label>Frequency {unreviewedFields.includes('frequency') && <span>(check OCR)</span>}<input value={draft.frequency} onChange={(event) => updateField('frequency', event.target.value)} /></label>
          <label>Duration <span>{unreviewedFields.includes('duration') ? '(check OCR; optional)' : '(optional)'}</span><input value={draft.duration} onChange={(event) => updateField('duration', event.target.value)} placeholder="e.g. 5 days" /></label>
          {error && <p className="scan-error" role="alert">{error}</p>}
          <div className="scan-modal-actions"><button className="scan-cancel-button" type="button" onClick={onClose}>Cancel</button><button className="scan-save-button" type="submit"><Check size={16} /> Save Changes</button></div>
        </form>
      </section>
    </div>
  )
}

function PrescriptionScan() {
  const navigate = useNavigate()
  const fileInput = useRef(null)
  const savingMedicinesRef = useRef(false)
  const user = getDemoSessionUser()
  const displayName = user?.fullName || 'Account'
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account'
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'A'
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [medicines, setMedicines] = useState([])
  const [medicineSource, setMedicineSource] = useState('empty')
  const [uploading, setUploading] = useState(false)
  const [savingMedicines, setSavingMedicines] = useState(false)
  const [prescriptions, setPrescriptions] = useState([])
  const [prescriptionsLoading, setPrescriptionsLoading] = useState(true)
  const [prescriptionsError, setPrescriptionsError] = useState('')
  const [editingMedicine, setEditingMedicine] = useState(null)
  const [reviewingPrescriptionId, setReviewingPrescriptionId] = useState('')

  useEffect(() => {
    if (!previewUrl) return undefined
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])
  useEffect(() => {
    let active = true
    requestAuthenticatedApi('/api/prescriptions')
      .then((result) => {
        if (active) setPrescriptions(Array.isArray(result.prescriptions) ? result.prescriptions : [])
      })
      .catch((loadError) => {
        if (!active) return
        if (loadError.status === 401) {
          clearDemoSession()
          navigate('/login', { replace: true, state: { message: 'Please log in again to view your prescriptions.' } })
        } else setPrescriptionsError(loadError.message || 'Prescriptions could not be loaded.')
      })
      .finally(() => { if (active) setPrescriptionsLoading(false) })
    return () => { active = false }
  }, [navigate])

  const filteredMedicines = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return medicines
    return medicines.filter((medicine) => Object.values(medicine).some((value) => String(value).toLowerCase().includes(query)))
  }, [medicines, search])
  const selectedMedicines = medicines.filter((medicine) => medicine.selected)
  const allSelected = medicines.length > 0 && medicines.every((medicine) => medicine.selected)

  function processFile(candidate) {
    if (!candidate) return
    setError('')
    setNotice('')
    if (!isSupportedFile(candidate)) {
      setError('Choose a JPG, JPEG, PNG, or PDF file.')
      return
    }
    if (candidate.size > MAX_FILE_SIZE) {
      setError('This file is larger than 5 MB. Choose a smaller prescription file.')
      return
    }
    setFile(candidate)
    setPreviewUrl(isImageFile(candidate) ? URL.createObjectURL(candidate) : '')
    setMedicines([])
    setMedicineSource('empty')
    setNotice('Upload the selected file to store it privately and read any clear printed text.')
  }

  function clearDraft() {
    setFile(null)
    setPreviewUrl('')
    setError('')
    setNotice('')
    setMedicines([])
    setMedicineSource('empty')
    setSearch('')
    if (fileInput.current) fileInput.current.value = ''
  }

  function logout() {
    clearDemoSession()
    navigate('/', { replace: true })
  }

  function toggleMedicine(id) {
    setMedicines((current) => current.map((medicine) => medicine.id === id ? { ...medicine, selected: !medicine.selected } : medicine))
  }

  function toggleAll() {
    const nextSelected = !allSelected
    setMedicines((current) => current.map((medicine) => ({ ...medicine, selected: nextSelected })))
  }

  function updateMedicine(updated) {
    setMedicines((current) => current.map((medicine) => medicine.id === updated.id ? updated : medicine))
    setEditingMedicine(null)
  }

  async function uploadPrescription() {
    if (!file || uploading) return
    setError('')
    setNotice('')
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const result = await requestAuthenticatedApi('/api/prescriptions', { method: 'POST', body: formData })
      setPrescriptions((current) => [result.prescription, ...current])
      applyPrescriptionResults(result.prescription)
      setNotice(result.message || 'Prescription uploaded. Review any OCR suggestions before saving.')
    } catch (uploadError) {
      if (uploadError.status === 401) {
        clearDemoSession()
        navigate('/login', { replace: true, state: { message: 'Please log in again to upload a prescription.' } })
      } else setError(uploadError.message || 'Prescription upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  function applyPrescriptionResults(prescription) {
    const results = Array.isArray(prescription.extractionResults) ? prescription.extractionResults : []
    if (prescription.mimeType === 'application/pdf') {
      setMedicineSource('unsupported-pdf')
      setMedicines([])
      return
    }
    if (!results.length) {
      setMedicineSource(prescription.extractionStatus === 'error' ? 'ocr-error' : prescription.extractionStatus === 'unreadable' ? 'unreadable' : 'no-results')
      setMedicines([])
      return
    }
    setMedicineSource('ocr')
    setMedicines(results.map((medicine, index) => ({
      ...medicine,
      id: `${prescription.id}-ocr-${index}`,
      selected: false,
      sourcePrescriptionId: prescription.id,
    })))
  }

  async function reviewSavedPrescription(prescription) {
    if (prescription.extractionResults?.length) {
      applyPrescriptionResults(prescription)
      setNotice('Stored OCR suggestions loaded. Check every field before selecting and saving any medicine.')
      return
    }
    if (prescription.mimeType === 'application/pdf') {
      applyPrescriptionResults(prescription)
      setNotice('This PDF is stored privately, but PDF OCR is not supported. No medicine text was extracted.')
      return
    }

    setReviewingPrescriptionId(prescription.id)
    setError('')
    setNotice('Re-reading the privately stored image…')
    try {
      const result = await requestAuthenticatedApi(`/api/prescriptions/${encodeURIComponent(prescription.id)}/reprocess`, { method: 'POST' })
      setPrescriptions((current) => current.map((item) => item.id === prescription.id ? result.prescription : item))
      applyPrescriptionResults(result.prescription)
      setNotice(result.message || 'Stored image OCR finished. Review any suggestions before saving medicines.')
    } catch (reviewError) {
      if (reviewError.status === 401) {
        clearDemoSession()
        navigate('/login', { replace: true, state: { message: 'Please log in again to review your prescriptions.' } })
      } else setError(reviewError.message || 'This prescription could not be reviewed. Please try again.')
    } finally {
      setReviewingPrescriptionId('')
    }
  }

  async function saveSelectedMedicines() {
    if (savingMedicinesRef.current) return
    setError('')
    if (!selectedMedicines.length) {
      setError('Select at least one medicine to save.')
      return
    }
    const invalidSelected = selectedMedicines.filter((medicine) => !medicine.name?.trim() || !medicine.dosage?.trim() || !medicine.frequency?.trim())
    const validSelected = selectedMedicines.filter((medicine) => medicine.name?.trim() && medicine.dosage?.trim() && medicine.frequency?.trim())
    if (invalidSelected.length) {
      const incompleteRows = invalidSelected.map((medicine) => {
        const missing = [
          !medicine.name?.trim() && 'name',
          !medicine.dosage?.trim() && 'dosage',
          !medicine.frequency?.trim() && 'frequency',
        ].filter(Boolean)
        return `${medicine.name?.trim() || 'Selected row'}: missing ${missing.join(', ')}`
      })
      setError(`${incompleteRows.join('; ')}. Edit these rows to complete required fields. Other selected valid rows will still be saved.`)
    }
    if (!validSelected.length) return
    savingMedicinesRef.current = true
    setSavingMedicines(true)
    let savedCount = 0
    let duplicateCount = 0
    const completedIds = new Set()
    const saveErrors = []
    const savedKeys = []
    try {
      const existingResult = await requestAuthenticatedApi('/api/medicines')
      const known = new Set((existingResult.medicines || []).map((medicine) => `${medicine.name.trim().toLowerCase()}|${(medicine.strength || '').trim().toLowerCase()}`))
      for (const medicine of validSelected) {
        const key = `${medicine.name.trim().toLowerCase()}|${(medicine.strength || '').trim().toLowerCase()}`
        if (known.has(key)) {
          duplicateCount += 1
          completedIds.add(medicine.id)
          continue
        }
        try {
          await requestAuthenticatedApi('/api/medicines', {
            method: 'POST',
            body: {
              name: medicine.name.trim(),
              strength: medicine.strength?.trim() || '',
              dosage: medicine.dosage.trim(),
              frequency: medicine.frequency.trim(),
              schedule: [],
              instructions: medicine.duration?.trim() ? `Duration: ${medicine.duration.trim()}` : '',
              status: 'Active',
            },
          })
          known.add(key)
          completedIds.add(medicine.id)
          savedKeys.push(key)
          savedCount += 1
        } catch (saveError) {
          if (saveError.status === 401) throw saveError
          saveErrors.push(`${medicine.name.trim()}: ${saveError.message || 'The API rejected this medicine.'}`)
        }
      }
      if (completedIds.size) setMedicines((current) => current.map((medicine) => completedIds.has(medicine.id) ? { ...medicine, selected: false } : medicine))
      if (savedCount) {
        try {
          const refreshedResult = await requestAuthenticatedApi('/api/medicines')
          const refreshedKeys = new Set((refreshedResult.medicines || []).map((medicine) => `${medicine.name.trim().toLowerCase()}|${(medicine.strength || '').trim().toLowerCase()}`))
          const visibleSavedCount = savedKeys.filter((key) => refreshedKeys.has(key)).length
          setNotice(visibleSavedCount === savedCount
            ? `${savedCount} selected medicine${savedCount === 1 ? '' : 's'} saved and confirmed from My Medicines.${duplicateCount ? ` ${duplicateCount} already-saved duplicate${duplicateCount === 1 ? ' was' : 's were'} skipped.` : ''}`
            : `${savedCount} medicine${savedCount === 1 ? '' : 's'} accepted by the API; ${visibleSavedCount} appeared in the refreshed My Medicines list. Reload My Medicines to check the latest data.`)
        } catch (refreshError) {
          if (refreshError.status === 401) throw refreshError
          setNotice(`${savedCount} medicine${savedCount === 1 ? '' : 's'} saved. My Medicines will reload from the backend when opened, but the list could not be refreshed here.`)
        }
      } else if (duplicateCount) {
        setNotice(`The selected medicine${duplicateCount === 1 ? ' is' : 's are'} already in My Medicines; no duplicate was added.`)
      }
      if (saveErrors.length) setError(saveErrors.join(' '))
      else if (!invalidSelected.length) setError('')
    } catch (saveError) {
      if (saveError.status === 401) {
        clearDemoSession()
        navigate('/login', { replace: true, state: { message: 'Please log in again to save medicines.' } })
      } else {
        setError(saveError.message || 'Selected medicines could not be saved. Please try again.')
      }
    } finally {
      savingMedicinesRef.current = false
      setSavingMedicines(false)
    }
  }

  function cancelScan() {
    clearDraft()
    navigate('/dashboard')
  }

  return (
    <main className="dashboard-page scan-page">
      <DashboardSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={logout} />
      <section className="dashboard-main">
        <DashboardHeader search={search} setSearch={setSearch} user={{ fullName: displayName, firstName, initials }} onLogout={logout} />
        <div className="scan-content">
          <div className="scan-page-heading">
            <div className="scan-page-heading-copy"><h1>Upload Prescription</h1><p>Upload a prescription for private storage and review possible medicine text from image files.</p></div>
            <button className="scan-mobile-menu" type="button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={19} /></button>
          </div>

          <section className="scan-upload-layout" aria-label="Upload prescription file">
            <div
              className={`scan-dropzone${isDragging ? ' dragging' : ''}${file ? ' has-file' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false) }}
              onDrop={(event) => { event.preventDefault(); setIsDragging(false); processFile(event.dataTransfer.files[0]) }}
            >
              <input ref={fileInput} className="scan-file-input" type="file" accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf" onChange={(event) => processFile(event.target.files[0])} aria-label="Choose a prescription file" />
              {previewUrl ? <img className="selected-image-preview" src={previewUrl} alt="Selected prescription preview" /> : file ? <span className="selected-file-icon"><FileText size={32} /></span> : <span className="upload-cloud-icon"><CloudUpload size={34} /></span>}
              {file ? <><strong className="dropzone-file-name">{file.name}</strong><span className="dropzone-file-meta">{formatSize(file.size)} · {isPdfFile(file) ? 'PDF document' : 'Image file'}</span></> : <><strong>Drag &amp; drop an image or PDF here</strong><span className="dropzone-or">or</span></>}
              <button className="choose-file-button" type="button" onClick={() => fileInput.current?.click()}>{file ? 'Choose Another File' : 'Choose File'}</button>
              <button className="scan-upload-button" type="button" onClick={uploadPrescription} disabled={!file || uploading}>{uploading ? 'Uploading…' : 'Upload Prescription'}</button>
              <small>Supports: JPG, PNG, PDF (Max 5MB)</small>
            </div>
          </section>

          <section className="scan-prescription-list" aria-labelledby="saved-prescriptions-heading">
            <div><h2 id="saved-prescriptions-heading">Your Uploaded Prescriptions</h2><p>Private files and safe OCR review status are listed here. Original files remain private.</p></div>
            {prescriptionsLoading ? <p role="status">Loading uploaded prescriptions…</p>
              : prescriptionsError ? <p className="scan-error" role="alert">{prescriptionsError}</p>
                : prescriptions.length ? <ul>{prescriptions.map((prescription) => <li key={prescription.id}><FileText size={16} /><span><strong>{prescription.originalName}</strong><small>{formatSize(prescription.size)} · Uploaded {new Date(prescription.createdAt).toLocaleDateString()} · {prescription.extractionResults?.length ? `${prescription.extractionResults.length} OCR suggestions` : prescription.extractionStatus === 'unsupported_pdf' ? 'PDF OCR unsupported' : prescription.extractionStatus === 'error' ? 'OCR unavailable' : prescription.extractionStatus === 'unreadable' ? 'Image unreadable' : 'No medicine suggestions'}</small></span><button type="button" disabled={reviewingPrescriptionId === prescription.id} onClick={() => reviewSavedPrescription(prescription)}>{reviewingPrescriptionId === prescription.id ? 'Reviewing…' : 'Review'}</button></li>)}</ul>
                  : <p>No prescriptions uploaded yet.</p>}
          </section>


          {error && <div className="scan-feedback scan-feedback-error" role="alert"><X size={16} /><span>{error}</span></div>}
          {notice && <div className="scan-feedback scan-feedback-success" role="status"><ShieldCheck size={17} /><span>{notice}</span><Link to="/medicines">View My Medicines</Link><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={15} /></button></div>}

          <section className="extracted-section" aria-labelledby="extracted-heading">
            <div className="extracted-heading-row">
              <div><h2 id="extracted-heading">OCR Results <span>(Review &amp; Confirm)</span></h2><p>{medicineSource === 'ocr' ? 'Possible fields recognized in the uploaded image. Review every field and edit uncertain or missing values.' : medicineSource === 'ocr-error' ? 'OCR could not run on this image. No medicine details were inferred; choose Review in prescription history to retry.' : medicineSource === 'unreadable' ? 'The image text was unreadable. No medicine details were inferred.' : medicineSource === 'unsupported-pdf' || (file && isPdfFile(file)) ? 'The PDF is stored privately, but PDF OCR is not supported. No text was extracted.' : medicineSource === 'no-results' ? 'No medicine details could be identified in this image. No values were guessed.' : 'Upload a PNG, JPG, or JPEG image to see any medicine text recognized by OCR.'}</p></div>
              {medicineSource === 'ocr' && <span className="ocr-extraction-tag">OCR · REVIEW REQUIRED</span>}
            </div>

            <div className="medicine-table-wrap">
              <table className="scan-medicine-table">
                <thead><tr>
                  <th className="scan-select-col"><input type="checkbox" aria-label="Select all medicines" checked={allSelected} onChange={toggleAll} /></th>
                  <th>Medicine Name</th><th>Strength</th><th>Dosage</th><th>Frequency</th><th>Action</th>
                </tr></thead>
                <tbody>
                  {filteredMedicines.map((medicine) => <tr key={medicine.id}>
                    <td className="scan-select-col"><input type="checkbox" aria-label={`Select ${medicine.name}`} checked={medicine.selected} onChange={() => toggleMedicine(medicine.id)} /></td>
                    <td className="scan-medicine-name"><span className="table-mobile-label">Medicine Name</span><span className="scan-table-pill"><Pill size={14} /></span>{medicine.name || <em>Name needs review</em>}{medicineSource === 'ocr' && <small className="ocr-review-fields">{medicine.reviewFields?.length ? `Review: ${medicine.reviewFields.join(', ')}` : 'Verify all OCR fields'}</small>}</td>
                    <td><span className="table-mobile-label">Strength</span>{medicine.strength || (medicineSource === 'ocr' ? <em>Needs review</em> : '—')}</td>
                    <td><span className="table-mobile-label">Dosage</span>{medicine.dosage || (medicineSource === 'ocr' ? <em>Needs review</em> : '—')}</td>
                    <td><span className="table-mobile-label">Frequency</span>{medicine.frequency || (medicineSource === 'ocr' ? <em>Needs review</em> : '—')}{medicine.duration && <small className="scan-duration">Duration: {medicine.duration}</small>}</td>
                    <td><button className="scan-edit-button" type="button" onClick={() => setEditingMedicine(medicine)}><Edit3 size={13} /> Edit</button></td>
                  </tr>)}
                  {!filteredMedicines.length && <tr><td className="scan-empty-row" colSpan="6">{search ? `No OCR results match “${search}”.` : medicineSource === 'empty' ? 'No OCR results yet. Upload an image to begin.' : 'No medicine details were recognized from this image.'}</td></tr>}
                </tbody>
              </table>
            </div>
            <p className="scan-storage-note"><ShieldCheck size={13} /> {medicineSource === 'ocr' ? 'OCR suggestions remain unconfirmed until selected and saved. Only the fields you review and confirm are added to My Medicines.' : 'Only OCR results from an uploaded image can be saved to My Medicines.'}</p>
            <div className="scan-actions-row">
              <button className="scan-save-button" type="button" disabled={savingMedicines} onClick={saveSelectedMedicines}><Save size={16} /> {savingMedicines ? 'Saving…' : 'Save to My Medicines'} <span>{selectedMedicines.length}</span></button>
              <button className="scan-cancel-button" type="button" onClick={cancelScan}>Cancel</button>
            </div>
          </section>
        </div>
      </section>
      {editingMedicine && <MedicineEditModal medicine={editingMedicine} onClose={() => setEditingMedicine(null)} onSave={updateMedicine} />}
    </main>
  )
}

export default PrescriptionScan
