export function isApplePlatform() {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)
}

export function searchShortcutLabel() {
  return isApplePlatform() ? '⌘K' : 'Ctrl K'
}
