export function displayName(user) {
  const explicit = user?.firstName?.trim()
  if (explicit) return explicit
  const local = user?.email?.split('@')[0]?.split(/[._+-]/)[0]?.trim()
  if (!local) return ''
  return local.charAt(0).toUpperCase() + local.slice(1)
}

export function displayInitial(user) {
  return (displayName(user) || '?').charAt(0).toUpperCase()
}
