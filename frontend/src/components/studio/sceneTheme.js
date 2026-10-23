/** Per-agent colors shared by the procedural lab and the office scene. */
export const ROOM_ACCENTS = {
  router: { floor: '#1d2b48', wall: '#2a3a5f', accent: '#5fb8ff' },
  chat: { floor: '#1b2a4c', wall: '#283d6a', accent: '#7aa2ff' },
  image: { floor: '#261e42', wall: '#362b5c', accent: '#b58bff' },
  video: { floor: '#16302f', wall: '#21494a', accent: '#5fe0d0' },
}

export const BENCH_ACCENT = '#9aa3b5'

export const PROVIDER_ACCENTS = { AGNES: '#5fe0d0', PUTER: '#b58bff' }

export function accentFor(agentId) {
  return ROOM_ACCENTS[agentId] ?? ROOM_ACCENTS.router
}
