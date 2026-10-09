import { Html } from '@react-three/drei'
import { useEffect, useMemo, useState } from 'react'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { FLOOR_Y, WALKWAY_TOP } from './labLayout.js'
import { useLabKit, useLabelPortal } from './labKit.js'

const WALL_HEIGHT = 0.95
const WALL_THICKNESS = 0.12
const DOOR_WIDTH = 1.3
const PLINTH = '#0b1120'
const SLAB_SIDE = '#141d31'
const METAL_DARK = '#1a2235'
const METAL = '#2a3550'
const DESK_TOP = '#33405e'

const LABEL_FONT = 'Inter, system-ui, sans-serif'
const NO_POINTER = { pointerEvents: 'none' }

/** Unit-box mesh scaled to `size`; every box in the lab shares one geometry. */
function Box({ size, material, cast = false, receive = false, ...props }) {
  const kit = useLabKit()
  return (
    <mesh
      geometry={kit.geometries.box}
      material={material}
      scale={size}
      castShadow={cast}
      receiveShadow={receive}
      {...props}
    />
  )
}

function Cylinder({ radius, height, material, cast = false, ...props }) {
  const kit = useLabKit()
  return (
    <mesh
      geometry={kit.geometries.cylinder}
      material={material}
      scale={[radius * 2, height, radius * 2]}
      castShadow={cast}
      {...props}
    />
  )
}

function wallSegments(length, hasDoor) {
  if (!hasDoor) return [[-length / 2, length / 2]]
  return [
    [-length / 2, -DOOR_WIDTH / 2],
    [DOOR_WIDTH / 2, length / 2],
  ]
}

/** Raised platform: dark plinth, slab with visible thickness, inset floor plate and lit front edges. */
export function Platform({ width, depth, accent }) {
  const kit = useLabKit()
  const plinth = kit.std(PLINTH, { roughness: 0.95 })
  const slab = kit.std(SLAB_SIDE, { roughness: 0.8, metalness: 0.2 })
  const floor = kit.std(accent.floor, { roughness: 0.75, metalness: 0.15 })
  const edge = kit.std(accent.accent, { emissive: accent.accent, emissiveIntensity: 0.55, roughness: 0.4 })
  const inset = 0.14
  return (
    <group>
      <mesh
        geometry={kit.geometries.plane}
        material={kit.blobShadow()}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.004, 0]}
        scale={[width * 1.2, depth * 1.2, 1]}
      />
      <Box size={[width + 0.3, 0.1, depth + 0.3]} position={[0, 0.05, 0]} material={plinth} receive />
      <Box size={[width, FLOOR_Y - 0.12, depth]} position={[0, 0.1 + (FLOOR_Y - 0.12) / 2, 0]} material={slab} cast receive />
      <Box
        size={[width - inset, 0.02, depth - inset]}
        position={[0, FLOOR_Y - 0.01, 0]}
        material={floor}
        receive
      />
      <lineSegments
        geometry={kit.floorGrid(width - inset, depth - inset)}
        material={kit.line(accent.accent, 0.09)}
        position={[0, FLOOR_Y + 0.002, 0]}
      />
      {/* Front gutters (the two sides facing the camera) */}
      <Box size={[width, 0.02, 0.05]} position={[0, FLOOR_Y - 0.03, depth / 2 - 0.035]} material={edge} />
      <Box size={[0.05, 0.02, depth]} position={[width / 2 - 0.035, FLOOR_Y - 0.03, 0]} material={edge} />
    </group>
  )
}

function SolidWall({ length, axis, offset, hasDoor, accent }) {
  const kit = useLabKit()
  const wall = kit.std(accent.wall, { roughness: 0.8, metalness: 0.1 })
  const cap = kit.std(accent.accent, { emissive: accent.accent, emissiveIntensity: 0.45, roughness: 0.4 })
  const post = kit.std(METAL, { roughness: 0.5, metalness: 0.5 })
  return wallSegments(length, hasDoor).map(([start, end]) => {
    const segment = end - start
    const mid = (start + end) / 2
    const position = axis === 'x' ? [mid, 0, offset] : [offset, 0, mid]
    const size = axis === 'x' ? [segment, WALL_HEIGHT, WALL_THICKNESS] : [WALL_THICKNESS, WALL_HEIGHT, segment]
    const capSize = axis === 'x' ? [segment, 0.03, WALL_THICKNESS + 0.02] : [WALL_THICKNESS + 0.02, 0.03, segment]
    return (
      <group key={start} position={position}>
        <Box size={size} position={[0, FLOOR_Y + WALL_HEIGHT / 2, 0]} material={wall} cast receive />
        <Box size={capSize} position={[0, FLOOR_Y + WALL_HEIGHT + 0.015, 0]} material={cap} />
        {hasDoor ? (
          <Box
            size={[0.16, WALL_HEIGHT + 0.06, 0.16]}
            position={[
              axis === 'x' ? (start < 0 ? segment / 2 : -segment / 2) : 0,
              FLOOR_Y + (WALL_HEIGHT + 0.06) / 2,
              axis === 'x' ? 0 : start < 0 ? segment / 2 : -segment / 2,
            ]}
            material={post}
            cast
          />
        ) : null}
      </group>
    )
  })
}

/** Low solid base with a glass pane above; reads as a partition rather than a wall. */
function GlassPartition({ length, axis, offset, hasDoor, accent }) {
  const kit = useLabKit()
  const base = kit.std(accent.wall, { roughness: 0.8, metalness: 0.1 })
  const frame = kit.std(METAL, { roughness: 0.45, metalness: 0.6 })
  const glass = kit.std('#9cc4ff', { roughness: 0.1, metalness: 0.1, opacity: 0.14 })
  const baseHeight = 0.3
  const paneHeight = WALL_HEIGHT - baseHeight - 0.05
  return wallSegments(length, hasDoor).map(([start, end]) => {
    const segment = end - start
    const mid = (start + end) / 2
    const position = axis === 'x' ? [mid, 0, offset] : [offset, 0, mid]
    const along = (len, thick) => (axis === 'x' ? [len, thick[0], thick[1]] : [thick[1], thick[0], len])
    const postAt = (t) => (axis === 'x' ? [t, 0, 0] : [0, 0, t])
    return (
      <group key={start} position={position}>
        <Box size={along(segment, [baseHeight, WALL_THICKNESS])} position={[0, FLOOR_Y + baseHeight / 2, 0]} material={base} cast receive />
        <Box
          size={along(segment, [paneHeight, 0.03])}
          position={[0, FLOOR_Y + baseHeight + paneHeight / 2, 0]}
          material={glass}
          renderOrder={2}
        />
        <Box size={along(segment, [0.04, 0.08])} position={[0, FLOOR_Y + WALL_HEIGHT - 0.03, 0]} material={frame} />
        {[-segment / 2, segment / 2].map((t) => (
          <Box
            key={t}
            size={[0.07, WALL_HEIGHT, 0.07]}
            position={[postAt(t)[0], FLOOR_Y + WALL_HEIGHT / 2, postAt(t)[2]]}
            material={frame}
            cast
          />
        ))}
      </group>
    )
  })
}

export function RoomTitle({ title, accent, position, compact }) {
  const portal = useLabelPortal()
  return (
    <Html position={position} portal={portal} center zIndexRange={[9, 0]} occlude={false} style={NO_POINTER}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: compact ? '4px' : '6px',
          fontFamily: LABEL_FONT,
          fontSize: compact ? '9.5px' : '12px',
          fontWeight: 600,
          letterSpacing: '0.03em',
          color: '#eef3ff',
          background: 'rgba(7,11,22,0.86)',
          padding: compact ? '1px 6px 1px 5px' : '3px 10px 3px 8px',
          borderRadius: '6px',
          whiteSpace: 'nowrap',
          border: `1px solid ${accent}66`,
          boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        <span
          aria-hidden="true"
          style={{ width: '6px', height: '6px', borderRadius: '2px', background: accent }}
        />
        {title}
      </div>
    </Html>
  )
}

/**
 * A lab room: raised platform, back wall (-z) and glass partition (-x), with
 * doorways on the sides listed in `doors`. Children render on the floor.
 * The title sits just inside the right (+x) edge: labels of robots in the room
 * in front rise over this room's front-left strip, so that side is avoided.
 * Furniture keeps the title spot clear.
 */
export function Room({ position, accent, title, compactTitle = title, width = 5, depth = 5, doors = [], labelTier, children }) {
  const compact = labelTier === 'compact'
  return (
    <group position={position}>
      <Platform width={width} depth={depth} accent={accent} />
      <SolidWall
        length={width}
        axis="x"
        offset={-depth / 2 + WALL_THICKNESS / 2}
        hasDoor={doors.includes('-z')}
        accent={accent}
      />
      <GlassPartition
        length={depth - WALL_THICKNESS}
        axis="z"
        offset={-width / 2 + WALL_THICKNESS / 2}
        hasDoor={doors.includes('-x')}
        accent={accent}
      />
      {children}
      <RoomTitle
        title={compact ? compactTitle : title}
        accent={accent.accent}
        compact={compact}
        position={[width / 2 - 0.45, FLOOR_Y, 0.4]}
      />
    </group>
  )
}

function Monitor({ position, rotationY = 0, accent }) {
  const kit = useLabKit()
  const bezel = kit.std('#0d1322', { roughness: 0.4, metalness: 0.4 })
  const screen = kit.std('#0f1a30', { emissive: accent, emissiveIntensity: 0.32, roughness: 0.3 })
  const stand = kit.std(METAL, { roughness: 0.5, metalness: 0.6 })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[0.2, 0.02, 0.14]} position={[0, 0.01, 0]} material={stand} />
      <Box size={[0.04, 0.16, 0.04]} position={[0, 0.1, -0.02]} material={stand} />
      <Box size={[0.62, 0.38, 0.04]} position={[0, 0.36, 0]} material={bezel} cast />
      <Box size={[0.56, 0.32, 0.01]} position={[0, 0.36, 0.022]} material={screen} />
    </group>
  )
}

function Stool({ position }) {
  const kit = useLabKit()
  const seat = kit.std('#3a4766', { roughness: 0.6 })
  const metal = kit.std(METAL, { roughness: 0.5, metalness: 0.6 })
  return (
    <group position={position}>
      <Cylinder radius={0.18} height={0.03} position={[0, 0.015, 0]} material={metal} />
      <Cylinder radius={0.035} height={0.36} position={[0, 0.2, 0]} material={metal} />
      <Cylinder radius={0.21} height={0.06} position={[0, 0.41, 0]} material={seat} cast />
    </group>
  )
}

/** Desk with two monitors, keyboard and stool, placed against the back wall. */
export function Workstation({ position, width = 1.9, accent }) {
  const kit = useLabKit()
  const top = kit.std(DESK_TOP, { roughness: 0.55, metalness: 0.2 })
  const side = kit.std(METAL_DARK, { roughness: 0.6, metalness: 0.3 })
  const keys = kit.std('#1b2438', { roughness: 0.5 })
  const keyGlow = kit.std('#1b2438', { emissive: accent, emissiveIntensity: 0.18, roughness: 0.5 })
  const deskHeight = 0.62
  return (
    <group position={position}>
      <Box size={[width, 0.06, 0.66]} position={[0, deskHeight, 0]} material={top} cast receive />
      <Box size={[0.06, deskHeight - 0.03, 0.6]} position={[-width / 2 + 0.06, (deskHeight - 0.03) / 2, 0]} material={side} cast />
      <Box size={[0.06, deskHeight - 0.03, 0.6]} position={[width / 2 - 0.06, (deskHeight - 0.03) / 2, 0]} material={side} cast />
      <Box size={[width - 0.2, 0.28, 0.03]} position={[0, deskHeight - 0.2, -0.28]} material={side} />
      <Monitor position={[-width * 0.22, deskHeight + 0.03, -0.12]} rotationY={0.18} accent={accent} />
      <Monitor position={[width * 0.2, deskHeight + 0.03, -0.12]} rotationY={-0.18} accent={accent} />
      <Box size={[0.5, 0.02, 0.16]} position={[0, deskHeight + 0.04, 0.14]} material={keys} />
      <Box size={[0.46, 0.005, 0.12]} position={[0, deskHeight + 0.052, 0.14]} material={keyGlow} />
      <Box size={[0.08, 0.02, 0.12]} position={[0.36, deskHeight + 0.04, 0.16]} material={keys} />
      <Stool position={[0, 0, 0.75]} />
    </group>
  )
}

export function Cabinet({ position, rotationY = 0, accent }) {
  const kit = useLabKit()
  const body = kit.std(METAL_DARK, { roughness: 0.6, metalness: 0.3 })
  const door = kit.std('#222c44', { roughness: 0.5, metalness: 0.3 })
  const handle = kit.std(accent, { emissive: accent, emissiveIntensity: 0.25, roughness: 0.4 })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[0.5, 0.75, 0.9]} position={[0, 0.375, 0]} material={body} cast receive />
      <Box size={[0.02, 0.32, 0.84]} position={[0.26, 0.2, 0]} material={door} />
      <Box size={[0.02, 0.32, 0.84]} position={[0.26, 0.56, 0]} material={door} />
      <Box size={[0.02, 0.02, 0.3]} position={[0.275, 0.38, 0]} material={handle} />
      <Box size={[0.02, 0.02, 0.3]} position={[0.275, 0.72, 0]} material={handle} />
    </group>
  )
}

export function Plant({ position }) {
  const kit = useLabKit()
  const pot = kit.std('#2a3550', { roughness: 0.6 })
  const leaf = kit.std('#2f6b5a', { roughness: 0.85 })
  return (
    <group position={position}>
      <Cylinder radius={0.17} height={0.3} position={[0, 0.15, 0]} material={pot} cast />
      <mesh geometry={kit.geometries.sphere} material={leaf} position={[0, 0.48, 0]} scale={[0.42, 0.42, 0.42]} castShadow />
      <mesh geometry={kit.geometries.sphere} material={leaf} position={[0.1, 0.62, 0.04]} scale={[0.26, 0.3, 0.26]} castShadow />
    </group>
  )
}

/** Small patch rack for the router room (cosmetic hardware, no status). */
export function PatchRack({ position, accent }) {
  const kit = useLabKit()
  const body = kit.std('#151c2d', { roughness: 0.5, metalness: 0.5 })
  const strip = kit.std('#0f1626', { emissive: accent, emissiveIntensity: 0.35, roughness: 0.4 })
  return (
    <group position={position}>
      <Box size={[0.62, 1.05, 0.55]} position={[0, 0.525, 0]} material={body} cast receive />
      {[0.25, 0.45, 0.65, 0.85].map((y) => (
        <Box key={y} size={[0.5, 0.06, 0.01]} position={[0, y, 0.28]} material={strip} />
      ))}
    </group>
  )
}

export function Easel({ position, rotationY = 0, accent }) {
  const kit = useLabKit()
  const wood = kit.std('#3a4560', { roughness: 0.7 })
  const canvas = kit.std('#d9def0', { roughness: 0.9 })
  const paint = kit.std(accent, { roughness: 0.8 })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[0.04, 1.1, 0.04]} position={[-0.25, 0.53, 0.05]} rotation={[0.12, 0, 0.1]} material={wood} cast />
      <Box size={[0.04, 1.1, 0.04]} position={[0.25, 0.53, 0.05]} rotation={[0.12, 0, -0.1]} material={wood} cast />
      <Box size={[0.04, 1.0, 0.04]} position={[0, 0.48, -0.2]} rotation={[-0.3, 0, 0]} material={wood} />
      <Box size={[0.7, 0.52, 0.03]} position={[0, 0.82, 0.1]} rotation={[0.12, 0, 0]} material={canvas} cast />
      <Box size={[0.4, 0.12, 0.01]} position={[-0.08, 0.86, 0.118]} rotation={[0.12, 0, 0]} material={paint} />
      <Box size={[0.18, 0.18, 0.01]} position={[0.18, 0.74, 0.118]} rotation={[0.12, 0, 0]} material={paint} />
    </group>
  )
}

export function CameraRig({ position, rotationY = 0, accent }) {
  const kit = useLabKit()
  const metal = kit.std(METAL, { roughness: 0.5, metalness: 0.6 })
  const body = kit.std('#141b2b', { roughness: 0.4, metalness: 0.4 })
  const lens = kit.std('#0a0f1a', { emissive: accent, emissiveIntensity: 0.2, roughness: 0.2, metalness: 0.5 })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {[0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((angle) => (
        <Box
          key={angle}
          size={[0.03, 0.82, 0.03]}
          position={[Math.sin(angle) * 0.14, 0.4, Math.cos(angle) * 0.14]}
          rotation={[Math.cos(angle) * 0.32, 0, -Math.sin(angle) * 0.32]}
          material={metal}
          cast
        />
      ))}
      <Box size={[0.26, 0.2, 0.36]} position={[0, 0.9, 0]} material={body} cast />
      <Cylinder radius={0.08} height={0.12} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.9, 0.24]} material={lens} />
    </group>
  )
}

export function LoungeSeat({ position, rotationY = 0, accent }) {
  const kit = useLabKit()
  const frame = kit.std(METAL_DARK, { roughness: 0.6, metalness: 0.3 })
  const cushion = kit.std('#2d3a5c', { roughness: 0.85 })
  const trim = kit.std(accent, { emissive: accent, emissiveIntensity: 0.15, roughness: 0.6 })
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <Box size={[1.1, 0.22, 0.5]} position={[0, 0.11, 0]} material={frame} cast receive />
      <Box size={[1.04, 0.1, 0.46]} position={[0, 0.27, 0.01]} material={cushion} />
      <Box size={[1.1, 0.42, 0.12]} position={[0, 0.33, -0.22]} material={cushion} cast />
      <Box size={[1.1, 0.02, 0.02]} position={[0, 0.22, 0.25]} material={trim} />
    </group>
  )
}

/** Server rack for a real provider service. Strips are identity accents, not status. */
export function ServerRack({ position, label, accent, showLabel }) {
  const kit = useLabKit()
  const portal = useLabelPortal()
  const [hovered, setHovered] = useState(false)
  const body = kit.std('#121a2b', { roughness: 0.5, metalness: 0.55 })
  const door = kit.std('#1a2338', { roughness: 0.35, metalness: 0.5 })
  const strip = kit.std('#0d1424', { emissive: accent, emissiveIntensity: 0.45, roughness: 0.4 })
  const vent = kit.std('#0a0f1a', { roughness: 0.9 })
  return (
    <group position={position}>
      <Box
        size={[0.9, 1.5, 0.7]}
        position={[0, 0.75, 0]}
        material={body}
        cast
        receive
        onPointerOver={(e) => {
          e.stopPropagation()
          setHovered(true)
        }}
        onPointerOut={() => setHovered(false)}
      />
      <Box size={[0.8, 1.38, 0.02]} position={[0, 0.75, 0.355]} material={door} />
      {[0.32, 0.52, 0.72, 0.92, 1.12, 1.32].map((y) => (
        <Box key={y} size={[0.62, 0.05, 0.01]} position={[0, y, 0.37]} material={strip} />
      ))}
      <Box size={[0.9, 0.08, 0.6]} position={[0, 1.54, 0]} material={vent} />
      <Html position={[0, 1.95, 0]} portal={portal} center zIndexRange={[8, 0]} occlude={false} style={NO_POINTER}>
        <div
          style={{
            visibility: showLabel || hovered ? 'visible' : 'hidden',
            fontFamily: LABEL_FONT,
            fontSize: '10px',
            fontWeight: 600,
            color: '#d6def0',
            background: 'rgba(7,11,22,0.82)',
            padding: '2px 7px',
            borderRadius: '6px',
            whiteSpace: 'nowrap',
            border: `1px solid ${accent}40`,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          {label}
        </div>
      </Html>
    </group>
  )
}

/** Floor-height bridge across the corridor between two facing doorways. */
function Bridge({ exit, entry, path, guide }) {
  const width = 1.1
  const alongX = exit.side.endsWith('x')
  const length = Math.abs(alongX ? entry.point[0] - exit.point[0] : entry.point[1] - exit.point[1]) + 0.1
  const center = [(exit.point[0] + entry.point[0]) / 2, (exit.point[1] + entry.point[1]) / 2]
  const along = (len, cross, height) => (alongX ? [len, height, cross] : [cross, height, len])
  return (
    <group position={[center[0], 0, center[1]]}>
      <Box size={along(length, width, FLOOR_Y)} position={[0, FLOOR_Y / 2, 0]} material={path} cast receive />
      {[-1, 1].map((sign) => (
        <Box
          key={sign}
          size={along(length, 0.04, 0.01)}
          position={alongX ? [0, FLOOR_Y + 0.004, sign * (width / 2 - 0.06)] : [sign * (width / 2 - 0.06), FLOOR_Y + 0.004, 0]}
          material={guide}
        />
      ))}
    </group>
  )
}

/**
 * Walkway for a real parent -> child link. Facing rooms get a short bridge;
 * anything else falls back to a ground-level path with steps up to each room.
 */
export function Walkway({ walkway, accent }) {
  const kit = useLabKit()
  const path = kit.std('#141c2e', { roughness: 0.85, metalness: 0.15 })
  const guide = kit.std(accent, { emissive: accent, emissiveIntensity: 0.35, roughness: 0.5 })
  const step = kit.std('#1a2438', { roughness: 0.8, metalness: 0.15 })
  const width = 0.85
  if (walkway.legs.length === 1) {
    return <Bridge exit={walkway.exit} entry={walkway.entry} path={step} guide={guide} />
  }
  return (
    <group>
      {walkway.legs.map(({ from, to }) => {
        const alongX = from[1] === to[1]
        const length = Math.abs(alongX ? to[0] - from[0] : to[1] - from[1]) + width
        const center = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
        return (
          <group key={`${from}-${to}`} position={[center[0], 0, center[1]]}>
            <Box
              size={alongX ? [length, WALKWAY_TOP, width] : [width, WALKWAY_TOP, length]}
              position={[0, WALKWAY_TOP / 2, 0]}
              material={path}
              receive
            />
            <Box
              size={alongX ? [length - width, 0.01, 0.05] : [0.05, 0.01, length - width]}
              position={[0, WALKWAY_TOP + 0.004, 0]}
              material={guide}
            />
          </group>
        )
      })}
      {[walkway.exit, walkway.entry].map(({ side, point }) => {
        const sign = side.startsWith('-') ? -1 : 1
        const onX = side.endsWith('x')
        const out = 0.3
        const stepHeight = (FLOOR_Y + WALKWAY_TOP) / 2
        return (
          <Box
            key={side + point}
            size={onX ? [0.3, stepHeight, width + 0.1] : [width + 0.1, stepHeight, 0.3]}
            position={[point[0] + (onX ? sign * out : 0), stepHeight / 2, point[1] + (onX ? 0 : sign * out)]}
            material={step}
            cast
            receive
          />
        )
      })}
    </group>
  )
}

function dashedLines(segments, dash = 0.32, gap = 0.28) {
  const points = []
  for (const [[x1, z1], [x2, z2]] of segments) {
    const length = Math.hypot(x2 - x1, z2 - z1)
    const ux = (x2 - x1) / length
    const uz = (z2 - z1) / length
    for (let t = 0; t + dash <= length; t += dash + gap) {
      points.push(x1 + ux * t, 0, z1 + uz * t, x1 + ux * (t + dash), 0, z1 + uz * (t + dash))
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  return geometry
}

/**
 * Shared base floor under every room: a slab whose top sits at y = 0, a lit
 * perimeter on the two camera-facing edges and dashed corridor markings.
 */
export function BaseFloor({ bounds, corridors, accent }) {
  const kit = useLabKit()
  const slab = kit.std('#0c1427', { roughness: 0.9, metalness: 0.1 })
  const side = kit.std('#111a2e', { roughness: 0.85, metalness: 0.2 })
  const trim = kit.std(accent, { emissive: accent, emissiveIntensity: 0.5, roughness: 0.4 })
  const width = bounds.maxX - bounds.minX
  const depth = bounds.maxZ - bounds.minZ
  const center = [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2]
  const thickness = 0.16
  const markings = useMemo(() => dashedLines(corridors), [corridors])
  useEffect(() => () => markings.dispose(), [markings])
  return (
    <group>
      <group position={[center[0], 0, center[1]]}>
        <Box size={[width + 0.24, 0.04, depth + 0.24]} position={[0, -thickness - 0.02, 0]} material={side} receive />
        <Box size={[width, thickness, depth]} position={[0, -thickness / 2, 0]} material={slab} receive />
        <lineSegments
          geometry={kit.floorGrid(width - 0.3, depth - 0.3, 1)}
          material={kit.line('#5f7bb8', 0.05)}
          position={[0, 0.002, 0]}
        />
        <Box size={[width, 0.03, 0.06]} position={[0, -0.02, depth / 2 - 0.02]} material={trim} />
        <Box size={[0.06, 0.03, depth]} position={[width / 2 - 0.02, -0.02, 0]} material={trim} />
      </group>
      <lineSegments geometry={markings} material={kit.line(accent, 0.35)} position={[0, 0.004, 0]} />
    </group>
  )
}

/** Cosmetic floor dock under a standby robot; it carries no status. */
export function ChargingPad({ position }) {
  const kit = useLabKit()
  const base = kit.std('#1a2235', { roughness: 0.6, metalness: 0.4 })
  const rim = kit.std('#3a4458', { roughness: 0.5, metalness: 0.3 })
  return (
    <group position={position}>
      <Cylinder radius={0.62} height={0.04} position={[0, 0.02, 0]} material={rim} />
      <Cylinder radius={0.54} height={0.05} position={[0, 0.025, 0]} material={base} />
    </group>
  )
}
