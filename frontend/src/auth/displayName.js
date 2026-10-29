export function displayName(user) {
  const handle = user?.username?.trim()
  return handle || ''
}

export function displayInitial(user) {
  return (displayName(user) || '?').charAt(0).toUpperCase()
}
