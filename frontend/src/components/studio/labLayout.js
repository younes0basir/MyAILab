/**
 * Pure layout for the isometric lab. Every room occupies one cell of a fixed
 * 3 x 2 grid on a shared base floor; walkways are drawn only for real
 * parent -> child links (`agent.children`).
 */

export const FLOOR_Y = 0.36
export const ROOM_SIZE = 5
export const WALKWAY_TOP = 0.14
/** Highest point the camera fit must keep in frame (robot lamps + label anchor). */
export const SCENE_TOP = 2.9

// Default isometric view. The studio camera starts here and can orbit away from it.
export const VIEW_FORWARD = [-0.23581282357588887, -0.9314606531247605, -0.2770800677016694]
export const VIEW_RIGHT = [0.7615393896958207, 0, -0.6481186295283581]
export const VIEW_UP = [-0.603697001962809, 0.3638420696956235, -0.7093439773063006]
/** Y rotation that turns a robot toward the camera's horizontal direction. */
export const FACE_CAMERA = Math.atan2(-VIEW_FORWARD[0], -VIEW_FORWARD[2])

/** Floor (x, z) offset that appears `right`, `up` units away on screen. */
function floorOffsetForScreen(right, up) {
  const [a, , b] = VIEW_RIGHT
  const [c, , d] = VIEW_UP
  const det = a * d - b * c
  return [(right * d - up * b) / det, (up * a - right * c) / det]
}

const ROOM_GAP = 0.7
const FLOOR_MARGIN = 0.7
const PITCH = ROOM_SIZE + ROOM_GAP

/** Grid cells as [column, row]; row 0 is the back row (-z). */
const RUNTIME_ROOM_CELLS = {
  chat: [-1, 0],
  router: [0, 0],
  image: [1, 0],
  video: [0, 1],
}
const BAY_CELL = [-1, 1]
const SERVER_CELL = [1, 1]

const cellPosition = ([column, row]) => [column * PITCH, 0, (row - 0.5) * PITCH]

export const SERVER_ROOM = { position: cellPosition(SERVER_CELL), width: ROOM_SIZE, depth: ROOM_SIZE }

/** Desk against the back wall; moves right when the back wall has a doorway. */
const DESK_WIDTH = 1.8
const DESK_BACK_Z = -ROOM_SIZE / 2 + 0.55

function workstationFor(doors) {
  const backDoor = doors.includes('-z')
  const width = backDoor ? 1.5 : DESK_WIDTH
  const x = backDoor ? 1.4 : -0.6
  const robotX = Math.min(ROOM_SIZE / 2 - 0.6, x + width / 2 + 0.35)
  return {
    desk: { position: [x, 0, DESK_BACK_Z], width },
    robot: [robotX, FLOOR_Y, DESK_BACK_Z + 0.75],
  }
}

function sideOf(axis, delta) {
  return `${delta < 0 ? '-' : '+'}${axis}`
}

function edgePoint(room, side) {
  const [x, , z] = room.position
  const half = side.endsWith('x') ? room.width / 2 : room.depth / 2
  const sign = side.startsWith('-') ? -1 : 1
  return side.endsWith('x') ? [x + sign * half, z] : [x, z + sign * half]
}

/**
 * L-shaped walkway: first along x at the parent's z, then along z into the
 * child. Returns the legs plus the room sides they pass through.
 */
function buildWalkway(from, to) {
  const [ax, , az] = from.position
  const [bx, , bz] = to.position
  const legs = []
  let exitSide
  let entrySide
  if (ax !== bx) {
    legs.push({ from: [ax, az], to: [bx, az] })
    exitSide = sideOf('x', bx - ax)
    entrySide = sideOf('x', ax - bx)
  }
  if (az !== bz) {
    legs.push({ from: [bx, az], to: [bx, bz] })
    if (!exitSide) exitSide = sideOf('z', bz - az)
    entrySide = sideOf('z', az - bz)
  }
  return {
    id: `${from.agentId}-${to.agentId}`,
    legs,
    exit: { roomId: from.agentId, side: exitSide, point: edgePoint(from, exitSide) },
    entry: { roomId: to.agentId, side: entrySide, point: edgePoint(to, entrySide) },
  }
}

/**
 * Robot slots in the standby bay, laid out in screen space: rows of two side
 * by side on screen, each row far enough below the previous one that a front
 * robot's label clears the robot behind it.
 */
function baySlots(count, origin) {
  if (count === 0) return []
  const columns = Math.min(count, 2)
  const rows = Math.ceil(count / columns)
  const rowStep = Math.min(2, 3.6 / Math.max(rows - 1, 1))
  return Array.from({ length: count }, (_, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const [dx, dz] = floorOffsetForScreen((column - (columns - 1) / 2) * 2.4, ((rows - 1) / 2 - row) * rowStep)
    // Offset back-left so the bay title on the right edge stays clear.
    return [origin[0] - 0.3 + dx, FLOOR_Y, origin[2] - 0.35 + dz]
  })
}

export function buildLabLayout(agents, services) {
  const rooms = agents
    .filter((agent) => agent.runtime === 'active' && RUNTIME_ROOM_CELLS[agent.id])
    .map((agent) => ({
      agentId: agent.id,
      agent,
      position: cellPosition(RUNTIME_ROOM_CELLS[agent.id]),
      width: ROOM_SIZE,
      depth: ROOM_SIZE,
    }))
  const roomById = new Map(rooms.map((room) => [room.agentId, room]))

  const walkways = []
  for (const room of rooms) {
    for (const childId of room.agent.children ?? []) {
      const child = roomById.get(childId)
      if (child) walkways.push(buildWalkway(room, child))
    }
  }

  /** @type {Record<string, string[]>} sides of each room that need a doorway */
  const doors = {}
  for (const walkway of walkways) {
    for (const end of [walkway.exit, walkway.entry]) {
      ;(doors[end.roomId] ??= []).push(end.side)
    }
  }
  for (const room of rooms) {
    room.workstation = workstationFor(doors[room.agentId] ?? [])
  }

  // Robots without a room share the standby bay: configured roles first, then
  // runtime agents that have no known room. Neither gets a workstation.
  const configured = agents.filter((agent) => agent.runtime === 'configured')
  const unassigned = agents.filter(
    (agent) => agent.runtime !== 'configured' && !roomById.has(agent.id),
  )
  const bayPosition = cellPosition(BAY_CELL)
  const slots = baySlots(configured.length + unassigned.length, bayPosition)
  const bench = configured.map((agent, index) => ({ agent, position: slots[index] }))
  const unassignedSlots = unassigned.map((agent, index) => ({
    agent,
    position: slots[configured.length + index],
  }))
  const bay =
    slots.length > 0
      ? {
          position: bayPosition,
          width: ROOM_SIZE,
          depth: ROOM_SIZE,
          title: unassigned.length > 0 ? 'Standby Bay' : 'Standby · not invoked',
          compactTitle: 'Standby',
        }
      : null

  const rackCount = Math.max(services.length, 1)
  const rackSpacing = Math.min(1.5, (SERVER_ROOM.width - 1.2) / rackCount)
  const racks = services.map((service, index) => ({
    service,
    position: [(index - (services.length - 1) / 2) * rackSpacing, FLOOR_Y, -SERVER_ROOM.depth / 2 + 0.75],
  }))

  // The base floor (and the camera fit) cover every occupied cell plus a margin.
  const cells = [...rooms, SERVER_ROOM, ...(bay ? [bay] : [])]
  const half = ROOM_SIZE / 2 + FLOOR_MARGIN
  const xs = cells.map((cell) => cell.position[0])
  const zs = cells.map((cell) => cell.position[2])
  const bounds = {
    minX: Math.min(...xs) - half,
    maxX: Math.max(...xs) + half,
    minZ: Math.min(...zs) - half,
    maxZ: Math.max(...zs) + half,
    maxY: SCENE_TOP,
  }

  // Dashed centerlines along the corridors between grid cells.
  const inset = FLOOR_MARGIN / 2
  const corridors = []
  for (let x = Math.min(...xs) + PITCH / 2; x < Math.max(...xs); x += PITCH) {
    corridors.push([[x, bounds.minZ + inset], [x, bounds.maxZ - inset]])
  }
  for (let z = Math.min(...zs) + PITCH / 2; z < Math.max(...zs); z += PITCH) {
    corridors.push([[bounds.minX + inset, z], [bounds.maxX - inset, z]])
  }

  return { rooms, walkways, doors, bench, unassigned: unassignedSlots, bay, racks, bounds, corridors }
}
