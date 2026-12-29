import { migrateDemoMedicineData } from './demoMedicines.js'
import { clearAuthToken } from '../services/authToken.js'

const ACCOUNTS_KEY = 'medsmart_demo_accounts_v1'
const SESSION_KEY = 'medsmart_demo_session_v1'
const PBKDF2_ITERATIONS = 100_000

function normalizeEmail(email) {
  return email.trim().toLowerCase()
}

function bytesToBase64(bytes) {
  let binary = ''
  bytes.forEach((byte) => { binary += String.fromCharCode(byte) })
  return btoa(binary)
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
}

async function createPasswordVerifier(password, saltBytes) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const verifier = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: PBKDF2_ITERATIONS },
    material,
    256,
  )
  return new Uint8Array(verifier)
}

export function getDemoAccounts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function findDemoAccount(email) {
  const normalizedEmail = normalizeEmail(email)
  if (!normalizedEmail) return null
  return getDemoAccounts().find((account) => account.email === normalizedEmail) || null
}

export function updateDemoAccountProfile({ email, fullName, newEmail, profile }) {
  const normalizedCurrentEmail = normalizeEmail(email)
  const normalizedNewEmail = normalizeEmail(newEmail || email)
  if (!normalizedCurrentEmail || !fullName?.trim() || !normalizedNewEmail) {
    return { account: null, error: 'Name and email are required.' }
  }
  const accounts = getDemoAccounts()
  const accountIndex = accounts.findIndex((account) => account.email === normalizedCurrentEmail)
  if (accountIndex < 0) return { account: null, error: 'The signed-in demo account could not be found.' }
  if (accounts.some((account, index) => index !== accountIndex && account.email === normalizedNewEmail)) {
    return { account: null, error: 'That email address is already registered to another demo account.' }
  }

  const existing = accounts[accountIndex]
  const updated = {
    ...existing,
    fullName: fullName.trim(),
    email: normalizedNewEmail,
    profile: { ...(existing.profile || {}), ...(profile || {}) },
    updatedAt: new Date().toISOString(),
  }
  if (normalizedCurrentEmail !== normalizedNewEmail) migrateDemoMedicineData(normalizedCurrentEmail, normalizedNewEmail)
  const nextAccounts = accounts.map((account, index) => index === accountIndex ? updated : account)
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(nextAccounts))

  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
    if (session?.email === normalizedCurrentEmail) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, email: normalizedNewEmail }))
    }
  } catch {
    // The profile remains saved; a malformed demo session will require signing in again.
  }
  return { account: updated, error: '' }
}

export async function registerDemoAccount({ fullName, email, password }) {
  const normalizedEmail = normalizeEmail(email)
  const accounts = getDemoAccounts()
  if (accounts.some((account) => account.email === normalizedEmail)) {
    return { account: null, error: 'This email is already registered in the demo account list.' }
  }

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const verifier = await createPasswordVerifier(password, salt)
  const account = {
    fullName: fullName.trim(),
    email: normalizedEmail,
    demoCredential: {
      scheme: 'PBKDF2-SHA-256',
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
      verifier: bytesToBase64(verifier),
    },
    createdAt: new Date().toISOString(),
  }
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, account]))
  return { account, error: '' }
}

export async function verifyDemoPassword(account, password) {
  if (!account?.demoCredential || typeof password !== 'string') return false
  const { scheme, iterations, salt, verifier } = account.demoCredential
  if (scheme !== 'PBKDF2-SHA-256' || iterations !== PBKDF2_ITERATIONS || !salt || !verifier) return false
  try {
    const actual = await createPasswordVerifier(password, base64ToBytes(salt))
    const expected = base64ToBytes(verifier)
    return actual.length === expected.length && actual.every((byte, index) => byte === expected[index])
  } catch {
    return false
  }
}

export async function changeDemoPassword(email, currentPassword, newPassword) {
  const account = findDemoAccount(email)
  if (!account || !(await verifyDemoPassword(account, currentPassword))) {
    return { error: 'Current password is incorrect.' }
  }
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const verifier = await createPasswordVerifier(newPassword, salt)
  const updated = {
    ...account,
    demoCredential: {
      scheme: 'PBKDF2-SHA-256',
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
      verifier: bytesToBase64(verifier),
    },
    updatedAt: new Date().toISOString(),
  }
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(getDemoAccounts().map((item) => item.email === account.email ? updated : item)))
  return { error: '' }
}

export function createDemoSession(account) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ email: account.email, createdAt: new Date().toISOString() }))
}

export function createApiUserSession(user) {
  const email = normalizeEmail(user.email)
  const accounts = getDemoAccounts()
  const existingAccount = accounts.find((account) => account.email === email)
  const account = {
    ...existingAccount,
    id: user.id,
    fullName: user.name,
    email,
    profile: existingAccount?.profile || {},
  }

  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(existingAccount
    ? accounts.map((item) => item.email === email ? account : item)
    : [...accounts, account]))
  createDemoSession(account)
  return account
}

export function getDemoSessionUser() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
    if (!session?.email) return null
    return findDemoAccount(session.email)
  } catch {
    return null
  }
}

export function clearDemoSession() {
  localStorage.removeItem(SESSION_KEY)
  clearAuthToken()
}

export function hasDemoSession() {
  return Boolean(getDemoSessionUser())
}

export const demoAuthStorageKeys = { accounts: ACCOUNTS_KEY, session: SESSION_KEY }
