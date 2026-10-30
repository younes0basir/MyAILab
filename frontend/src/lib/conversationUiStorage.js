const UI_STORAGE_KEY = 'myailab.chat.ui'

/** @typedef {{ activeId?: string | null, modelId?: string, imageModelId?: string, imageDefaultVersion?: number, mode?: string }} UiPrefs */

/** @returns {UiPrefs | null} */
export function loadUiPrefs() {
  try {
    const raw = localStorage.getItem(UI_STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || typeof data !== 'object') return null
    return /** @type {UiPrefs} */ (data)
  } catch {
    return null
  }
}

/** @param {UiPrefs} prefs */
export function saveUiPrefs(prefs) {
  localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(prefs))
}
