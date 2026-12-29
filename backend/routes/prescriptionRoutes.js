import { Router } from 'express'
import { Buffer } from 'node:buffer'
import { mkdirSync, unlink } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import Prescription from '../models/Prescription.js'
import { authMiddleware } from '../middleware/authMiddleware.js'
import { readPrescriptionImage } from '../services/prescriptionOcr.js'
import { findUserPrescriptions } from '../services/medicalReportRecords.js'

const router = Router()
const maxFileSize = 5 * 1024 * 1024
const uploadDirectory = fileURLToPath(new URL('../private-uploads/prescriptions/', import.meta.url))
mkdirSync(uploadDirectory, { recursive: true })
const mimeByExtension = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf' }
const signatures = {
  '.jpg': (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  '.jpeg': (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  '.png': (buffer) => buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  '.pdf': (buffer) => buffer.subarray(0, 5).toString() === '%PDF-',
}

function removeFile(filePath) {
  if (filePath) unlink(filePath, () => {})
}

function publicUploadError(error) {
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return { status: 400, message: error.message }
  }
  if (error.name?.startsWith('Mongo') || error.name?.startsWith('Mongoose')) {
    return { status: 503, message: 'MongoDB could not save the prescription metadata. Check the backend database connection and try again.' }
  }
  if (['EACCES', 'EPERM', 'ENOSPC', 'ENOENT'].includes(error.code)) {
    return { status: 500, message: 'The server could not read or store the uploaded file. Check private upload directory permissions and available disk space.' }
  }

  const safeDetail = String(error.message || 'Unexpected error')
    .replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[database connection]')
    .replace(/(?:[A-Za-z]:)?(?:\/[^\s/]+)+/g, '[server path]')
    .slice(0, 240)
  return { status: 500, message: `Prescription upload failed (${error.name || 'Error'}): ${safeDetail}` }
}

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (_request, file, callback) => callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: maxFileSize, files: 1, fields: 0 },
  fileFilter: (_request, file, callback) => {
    const extension = extname(file.originalname).toLowerCase()
    if (!mimeByExtension[extension] || file.mimetype !== mimeByExtension[extension]) return callback(new Error('Choose a valid JPG, PNG, or PDF file.'))
    return callback(null, true)
  },
})

function handleUpload(request, response, next) {
  upload.single('file')(request, response, (error) => {
    if (!error) return next()
    if (error.code === 'LIMIT_FILE_SIZE') return response.status(413).json({ message: 'File must be 5 MB or smaller.' })
    return response.status(400).json({ message: error.message || 'A valid prescription file is required.' })
  })
}

function presentPrescription(prescription) {
  return {
    id: prescription.id,
    originalName: prescription.originalName,
    mimeType: prescription.mimeType,
    size: prescription.size,
    extractionStatus: prescription.extractionStatus,
    extractionResults: prescription.extractionResults.map((medicine) => ({
      name: medicine.name,
      strength: medicine.strength,
      dosage: medicine.dosage,
      frequency: medicine.frequency,
      duration: medicine.duration,
      confidence: medicine.confidence,
      reviewFields: medicine.reviewFields,
      needsReview: medicine.needsReview,
    })),
    createdAt: prescription.createdAt,
  }
}

router.use(authMiddleware)

router.get('/', async (request, response) => {
  try {
    const prescriptions = await findUserPrescriptions(Prescription, request.userId)
    return response.status(200).json({ prescriptions: prescriptions.map(presentPrescription) })
  } catch (error) {
    console.error(`Loading prescriptions failed: ${error.message}`)
    return response.status(500).json({ message: 'Prescriptions could not be loaded. Please try again.' })
  }
})

router.post('/', handleUpload, async (request, response) => {
  const file = request.file
  if (!file) return response.status(400).json({ message: 'Choose a JPG, PNG, or PDF prescription file.' })
  const extension = extname(file.originalname).toLowerCase()
  try {
    const bytes = await readFile(file.path)
    if (!signatures[extension]?.(bytes)) {
      removeFile(file.path)
      return response.status(400).json({ message: 'The file contents do not match a supported prescription format.' })
    }

    const safeOriginalName = basename(file.originalname.replaceAll('\\', '/')).split('').filter((character) => {
      const code = character.charCodeAt(0)
      return code > 31 && code !== 127
    }).join('').slice(0, 180) || 'prescription'
    let extractionStatus = 'unsupported_pdf'
    let extractionResults = []
    let ocrMessage = 'PDF was stored securely. PDF text extraction is not supported; no OCR results were created.'
    if (mimeByExtension[extension] !== 'application/pdf') {
      try {
        const extraction = await readPrescriptionImage(file.path)
        extractionStatus = extraction.status
        extractionResults = extraction.results
        ocrMessage = extraction.status === 'needs_review'
          ? 'Image text was processed locally. Review every suggested field before saving medicines.'
          : extraction.status === 'unreadable'
            ? 'The image was stored, but its text was unreadable. No medicine details were inferred.'
            : 'Image text was processed, but no medicine rows could be identified. No details were inferred.'
      } catch (ocrError) {
        extractionStatus = 'error'
        ocrMessage = 'The image was stored, but local OCR could not run. Please review the file manually.'
        console.error(`Prescription OCR failed: ${ocrError.message}`)
      }
    }

    const prescription = await Prescription.create({
      user: request.userId,
      storageName: file.filename,
      originalName: safeOriginalName,
      mimeType: mimeByExtension[extension],
      size: file.size,
      extractionStatus,
      extractionResults,
    })
    return response.status(201).json({
      message: ocrMessage,
      prescription: presentPrescription(prescription),
    })
  } catch (error) {
    removeFile(file.path)
    console.error(`Saving prescription failed: ${error.message}`)
    const failure = publicUploadError(error)
    return response.status(failure.status).json({ message: failure.message })
  }
})

router.post('/:id/reprocess', async (request, response) => {
  if (!/^[a-f\d]{24}$/i.test(request.params.id)) return response.status(404).json({ message: 'Prescription not found.' })

  try {
    const prescription = await Prescription.findOne({ _id: request.params.id, user: request.userId }).select('+storageName')
    if (!prescription) return response.status(404).json({ message: 'Prescription not found.' })
    if (prescription.mimeType === 'application/pdf') {
      return response.status(422).json({ message: 'PDF OCR is not supported. No text was extracted.' })
    }

    const storageName = basename(prescription.storageName || '')
    const imagePath = resolve(uploadDirectory, storageName)
    const directoryPrefix = `${resolve(uploadDirectory)}${sep}`
    if (!storageName || !imagePath.startsWith(directoryPrefix)) return response.status(404).json({ message: 'The private prescription file is unavailable.' })

    const extension = extname(storageName).toLowerCase()
    const expectedMimeType = mimeByExtension[extension]
    if (!expectedMimeType || expectedMimeType !== prescription.mimeType || extension === '.pdf') {
      return response.status(400).json({ message: 'The stored file type is not supported for image OCR.' })
    }
    const bytes = await readFile(imagePath)
    if (!signatures[extension]?.(bytes)) return response.status(400).json({ message: 'The stored file did not pass image validation.' })

    const extraction = await readPrescriptionImage(imagePath)
    prescription.extractionStatus = extraction.status
    prescription.extractionResults = extraction.results
    await prescription.save()
    return response.status(200).json({
      message: extraction.status === 'needs_review'
        ? 'OCR suggestions were refreshed. Review every field before saving medicines.'
        : extraction.status === 'unreadable'
          ? 'The stored image text is unreadable. No medicine details were inferred.'
          : 'No medicine details could be identified in the stored image. No values were guessed.',
      prescription: presentPrescription(prescription),
    })
  } catch (error) {
    console.error(`Reprocessing prescription failed: ${error.message}`)
    const failure = publicUploadError(error)
    return response.status(failure.status).json({ message: failure.message })
  }
})

export default router
