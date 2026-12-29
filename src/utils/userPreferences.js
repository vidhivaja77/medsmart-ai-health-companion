const DEFAULT_PREFERENCES = { theme: 'light', language: 'en' }

export function normalizeUserPreferences(preferences) {
  return {
    theme: preferences?.theme === 'dark' ? 'dark' : 'light',
    language: 'en',
  }
}

export function userPreferencesStorageKey(email) {
  return `medsmart_user_preferences_v1:${encodeURIComponent(String(email || '').trim().toLowerCase())}`
}

export function saveUserPreferences(email, preferences) {
  if (!email || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(userPreferencesStorageKey(email), JSON.stringify(normalizeUserPreferences(preferences)))
  } catch {
    // Backend preferences remain authoritative if local caching is unavailable.
  }
}

export function getUserPreferences(email) {
  if (!email || typeof localStorage === 'undefined') return { ...DEFAULT_PREFERENCES }
  try {
    return normalizeUserPreferences(JSON.parse(localStorage.getItem(userPreferencesStorageKey(email)) || '{}'))
  } catch {
    return { ...DEFAULT_PREFERENCES }
  }
}

export function applyUserPreferences(preferences) {
  if (typeof document === 'undefined') return
  const normalized = normalizeUserPreferences(preferences)
  document.documentElement.dataset.medsmartTheme = normalized.theme
  document.documentElement.lang = normalized.language
}

export function applySavedUserPreferences(email) {
  applyUserPreferences(getUserPreferences(email))
}
