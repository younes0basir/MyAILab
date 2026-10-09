/**
 * Maps an agent record to how its robot is drawn. Only values the backend
 * actually reports are honored; anything else is shown as unknown. Each
 * state pairs a color with a glyph so status never depends on color alone.
 */
const ROBOT_STATES = {
  active: {
    kind: 'active',
    label: 'Active',
    glyph: '●',
    lamp: '#4ade80',
    lampGlow: 1.4,
    eyes: 'bright',
  },
  idle: {
    kind: 'idle',
    label: 'Idle',
    glyph: '○',
    lamp: '#e5c46a',
    lampGlow: 0.6,
    eyes: 'neutral',
  },
  offline: {
    kind: 'offline',
    label: 'Offline',
    glyph: '×',
    lamp: '#7a2f3a',
    lampGlow: 0,
    eyes: 'off',
  },
  unknown: {
    kind: 'unknown',
    label: 'Status unknown',
    glyph: '?',
    lamp: '#8b95aa',
    lampGlow: 0.25,
    eyes: 'neutral',
  },
  dormant: {
    kind: 'dormant',
    label: 'Configured · not invoked',
    glyph: '–',
    lamp: '#3b4252',
    lampGlow: 0,
    eyes: 'off',
  },
}

export function robotStateOf(agent) {
  if (agent.runtime === 'configured') return ROBOT_STATES.dormant
  switch (agent.status) {
    case 'active':
    case 'working':
      return ROBOT_STATES.active
    case 'idle':
      return ROBOT_STATES.idle
    case 'offline':
    case 'disconnected':
      return ROBOT_STATES.offline
    default:
      return ROBOT_STATES.unknown
  }
}
