/**
 * Pure layout for the office GLB (public/models/open-plan-office.glb). Item
 * names and positions come from docs/agent-world/model-glb-inventory.json
 * (glTF metres, +Y up). Placement follows the same rules as labLayout.js:
 * runtime agents with a known desk stand at it; configured-only roles and
 * unplaced runtime agents share a standby zone.
 */

export const OFFICE_MODEL_URL = `${import.meta.env.BASE_URL}models/open-plan-office.glb`
export const OFFICE_ROOT = 'open-plan-floor'
export const OFFICE_ROBOT_SCALE = 1

/**
 * Original worker groups and the boardroom ceiling are not drawn with the
 * furniture. Ceiling tiles block the isometric camera. Worker groups would
 * duplicate the employees cloned from the same file. `clears` is the chair
 * removed only when that worker cannot be cloned and the procedural robot
 * stands in its place; a seated clone keeps the chair it was modeled on.
 *
 * `rotationY` turns the cloned group so its authored forward (+Z at yaw 0,
 * the same facing as the seated typists) looks at the desk. It does not
 * change the baked pose. Heights are the inventory bounding-box heights.
 */
const ALWAYS_HIDDEN = /^\d+-(worker-|ceiling-)/

/**
 * Desks for runtime agent ids from GET /api/ai/agents. Positions are the
 * verified floor points (glTF metres). Each `worker` is an existing group
 * in the office GLB.
 */
const STATIONS = {
  router: {
    desk: '192-desk-standing',
    worker: '092-worker-presenting',
    position: [5.4, 0, -1.3],
    rotationY: 0,
    height: 1.86,
    clears: [],
  },
  chat: {
    desk: '121-desk-bench-two',
    worker: '125-worker-seated-typing',
    position: [-1.7, 0, -1.2],
    rotationY: 0,
    height: 1.25,
    clears: ['124-task-chair'],
  },
  image: {
    desk: '144-desk-bench-two',
    worker: '148-worker-seated-typing',
    position: [1.9, 0, -1.2],
    rotationY: 0,
    height: 1.25,
    clears: ['147-task-chair'],
  },
  video: {
    desk: '194-desk-l-shaped',
    worker: '123-worker-seated-typing',
    position: [6.6, 0, 1.45],
    rotationY: 0,
    height: 1.25,
    clears: ['195-mesh-chair'],
  },
}

export const SERVER_CORNER = { item: '100-server-rack', labelPosition: [-3.4, 2.35, -5.4] }

/** Items the layout depends on; a model without them falls back to the procedural lab. */
export const OFFICE_ANCHORS = [
  ...new Set([
    ...Object.values(STATIONS).flatMap((station) => [station.desk, ...station.clears]),
    SERVER_CORNER.item,
  ]),
]

// Open floor between the kitchenette and the desk pods.
const STANDBY = { origin: [-2.2, 0, -3.0], columns: 5, spacing: 1.3, rowStep: 1.1 }

function standbySlot(index, count) {
  const columns = Math.min(count, STANDBY.columns)
  const column = index % STANDBY.columns
  const row = Math.floor(index / STANDBY.columns)
  const [x, y, z] = STANDBY.origin
  return [x + (column - (columns - 1) / 2) * STANDBY.spacing, y, z - row * STANDBY.rowStep]
}

export function isHiddenOfficeItem(name, clearedItems) {
  return ALWAYS_HIDDEN.test(name) || clearedItems.has(name)
}

export function buildOfficeLayout(agents) {
  const stations = agents
    .filter((agent) => agent.runtime === 'active' && STATIONS[agent.id])
    .map((agent) => {
      const station = STATIONS[agent.id]
      return {
        agent,
        position: station.position,
        rotationY: station.rotationY,
        worker: station.worker,
        height: station.height,
        clears: station.clears,
      }
    })
  const placed = new Set(stations.map(({ agent }) => agent.id))

  const configured = agents.filter((agent) => agent.runtime === 'configured')
  const unassigned = agents.filter((agent) => agent.runtime !== 'configured' && !placed.has(agent.id))
  const waiting = [...configured, ...unassigned]
  const standby = waiting.map((agent, index) => ({ agent, position: standbySlot(index, waiting.length) }))

  const [x, , z] = STANDBY.origin
  const columns = Math.min(waiting.length, STANDBY.columns)
  const standbyZone =
    standby.length > 0
      ? {
          title: unassigned.length > 0 ? 'Standby Bay' : 'Standby · not invoked',
          compactTitle: 'Standby',
          // Left of the first row, clear of the robot labels above the row.
          labelPosition: [x - ((columns + 1) / 2) * STANDBY.spacing - 0.4, 1.1, z],
        }
      : null

  return { stations, standby, standbyZone }
}
