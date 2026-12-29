import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {
  applySavedUserPreferences,
  getUserPreferences,
  saveUserPreferences,
  userPreferencesStorageKey,
} from './userPreferences.js'

test('saved preferences are account-scoped and restore theme and English language', () => {
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key) { return values.get(key) ?? null },
      setItem(key, value) { values.set(key, String(value)) },
    },
  })
  try {
    saveUserPreferences('Person@Example.com', { theme: 'dark', language: 'hi' })
    assert.deepEqual(getUserPreferences('person@example.com'), { theme: 'dark', language: 'en' })
    assert.deepEqual(getUserPreferences('another@example.com'), { theme: 'light', language: 'en' })
    assert.ok(values.has(userPreferencesStorageKey('person@example.com')))
  } finally {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage)
    else delete globalThis.localStorage
  }
})

test('saved theme is reapplied on route changes and updates the document theme', async () => {
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const values = new Map()
  const documentElement = { dataset: {}, style: {}, lang: '' }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
  })
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { documentElement } })
  try {
    saveUserPreferences('owner@example.com', { theme: 'dark', language: 'en' })
    applySavedUserPreferences('owner@example.com')
    assert.equal(documentElement.dataset.medsmartTheme, 'dark')
    applySavedUserPreferences('owner@example.com')
    assert.equal(documentElement.dataset.medsmartTheme, 'dark')
    const appSource = await readFile(new URL('../App.jsx', import.meta.url), 'utf8')
    assert.match(appSource, /\[location\.pathname\]/)
    const globalStyles = await readFile(new URL('../index.css', import.meta.url), 'utf8')
    assert.match(globalStyles, /html\[data-medsmart-theme="dark"\] \.dashboard-page/)
    assert.match(globalStyles, /\.contact-page, \.how-page, \.login-page/)
    assert.match(globalStyles, /color-scheme: dark/)
    const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8')
    assert.match(html, /medsmart_user_preferences_v1/)
  } finally {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage)
    else delete globalThis.localStorage
    if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument)
    else delete globalThis.document
  }
})

test('Settings no longer renders notification controls and only offers English', async () => {
  const settingsSource = await readFile(new URL('../pages/Settings.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(settingsSource, /Notifications|medicineReminders|prescriptionUpdates|healthTips/)
  assert.match(settingsSource, /<option value="en">English<\/option>/)
  assert.doesNotMatch(settingsSource, /<option value="hi">/)
  assert.match(settingsSource, /packageInfo\.version/)
  assert.match(settingsSource, /to="\/contact"/)
  assert.match(settingsSource, /Medical disclaimer/)
  assert.match(settingsSource, /\/api\/auth\/change-password/)
})
