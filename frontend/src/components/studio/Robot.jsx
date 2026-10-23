import { Html } from '@react-three/drei'
import { useEffect, useState } from 'react'
import { useLabKit, useLabelPortal } from './labKit.js'
import { robotStateOf } from './robotStatus.js'

const LABEL_FONT = 'Inter, system-ui, sans-serif'
const FLAT = [-Math.PI / 2, 0, 0]
const ROBOT_SCALE = 1.55
// Bottom-center of the label sits just above the head. Applied to drei's
// wrapper so its hit box matches the visible label instead of covering the robot.
const LABEL_ANCHOR = { transform: 'translate(-50%, calc(-100% - 4px))', pointerEvents: 'none' }

/**
 * One real agent record. Without `figure`, this is the procedural robot:
 * appearance follows `robotStateOf(agent)` and there is no idle animation, so
 * an unknown, offline, or configured agent never looks like it is working.
 *
 * `figure` is a cloned office worker (shared materials, baked pose). The pose
 * is not moved or recolored. A configured agent never uses that pose — the
 * procedural dormant robot is drawn instead. Status is a floor ring and a
 * small lamp, plus the label.
 *
 * variant "room": agent at its own workstation. variant "bench": agent with
 * no room (configured-only roles or unplaced agents).
 */
export function Robot({
  agent,
  position,
  rotationY = 0,
  scale = ROBOT_SCALE,
  accent,
  selected,
  onSelect,
  labelTier,
  variant = 'room',
  figure = null,
  figureHeight = 1.62,
}) {
  const [hovered, setHovered] = useState(false)
  const portal = useLabelPortal()
  const state = robotStateOf(agent)
  const employee = figure?.isObject3D && agent.runtime !== 'configured' ? figure : null

  useEffect(() => {
    if (!hovered) return undefined
    document.body.style.cursor = 'pointer'
    return () => {
      document.body.style.cursor = ''
    }
  }, [hovered])

  const emphasized = hovered || selected
  const hitHeight = employee ? figureHeight + 0.22 : 1.7
  const labelY = employee ? figureHeight + 0.14 : 1.62 * scale

  return (
    <group position={position}>
      <group rotation={[0, rotationY, 0]} scale={employee ? 1 : scale}>
        {employee ? (
          <WorkerFigure
            object={employee}
            state={state}
            accent={accent}
            hovered={hovered}
            selected={selected}
            height={figureHeight}
          />
        ) : (
          <RobotBody state={state} accent={accent} hovered={hovered} selected={selected} />
        )}
        <RobotHitArea
          onSelect={() => onSelect(agent.id)}
          onHover={setHovered}
          height={hitHeight}
        />
      </group>
      <Html
        position={[0, labelY, 0]}
        portal={portal}
        occlude={false}
        style={LABEL_ANCHOR}
        zIndexRange={selected ? [60, 50] : hovered ? [70, 61] : [30, 10]}
      >
        <RobotLabel
          agent={agent}
          state={state}
          accent={accent}
          selected={selected}
          emphasized={emphasized}
          labelTier={labelTier}
          variant={variant}
          onSelect={() => onSelect(agent.id)}
          onHover={setHovered}
        />
      </Html>
    </group>
  )
}

function RobotHitArea({ onSelect, onHover, height = 1.7 }) {
  const kit = useLabKit()
  return (
    <mesh
      geometry={kit.geometries.cylinder}
      material={kit.hitArea()}
      scale={[1, height, 1]}
      position={[0, height / 2, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        onHover(true)
      }}
      onPointerOut={() => onHover(false)}
    />
  )
}

/**
 * Baked worker plus status marks. The cloned group is not translated, scaled,
 * or recolored — its materials stay the shared GLTF materials.
 */
function WorkerFigure({ object, state, accent, hovered, selected, height }) {
  const kit = useLabKit()
  const g = kit.geometries
  const lamp = kit.std(state.lamp, { emissive: state.lamp, emissiveIntensity: state.lampGlow, roughness: 0.35 })
  const showSelection = selected || hovered

  return (
    <group>
      <mesh
        geometry={g.ring}
        material={kit.basic(state.lamp, { opacity: state.kind === 'dormant' ? 0.35 : 0.85 })}
        rotation={FLAT}
        position={[0, 0.015, 0]}
        scale={[1.55, 1.55, 1]}
      />
      {showSelection ? (
        <mesh
          geometry={g.ring}
          material={selected ? kit.basic(accent) : kit.basic(accent, { opacity: 0.45 })}
          rotation={FLAT}
          position={[0, 0.03, 0]}
          scale={[2.05, 2.05, 1]}
        />
      ) : null}
      <primitive object={object} />
      <mesh geometry={g.sphere} material={lamp} position={[0, height + 0.08, 0]} scale={[0.07, 0.07, 0.07]} />
    </group>
  )
}

function RobotBody({ state, accent, hovered, selected }) {
  const kit = useLabKit()
  const g = kit.geometries
  const dormant = state.kind === 'dormant'
  const lift = hovered ? 0.05 : 0

  const shell = kit.std(dormant ? '#4a5262' : hovered ? '#6a7ca6' : '#56678f', { roughness: 0.45, metalness: 0.25 })
  const trim = kit.std(dormant ? '#5a6273' : hovered ? '#8a9bc4' : '#7484ab', { roughness: 0.5, metalness: 0.25 })
  const joint = kit.std('#1a2132', { roughness: 0.6, metalness: 0.4 })
  const visor = kit.std('#090e1a', { roughness: 0.2, metalness: 0.4 })
  const chest = dormant
    ? kit.std('#474e5d', { roughness: 0.6 })
    : kit.std(accent, { emissive: accent, emissiveIntensity: selected ? 0.8 : 0.45, roughness: 0.4 })
  const lamp = kit.std(state.lamp, { emissive: state.lamp, emissiveIntensity: state.lampGlow, roughness: 0.35 })
  const eyeMaterial =
    state.eyes === 'bright' ? kit.basic(accent) : state.eyes === 'neutral' ? kit.basic('#c3cde2') : kit.basic('#2a303c')
  const armTilt = state.kind === 'active' ? 0.38 : 0.08

  return (
    <group>
      <mesh geometry={g.plane} material={kit.blobShadow()} rotation={FLAT} position={[0, 0.006, 0]} scale={[1.15, 1.15, 1]} />
      {selected || hovered ? (
        <mesh
          geometry={g.ring}
          material={selected ? kit.basic(accent) : kit.basic(accent, { opacity: 0.45 })}
          rotation={FLAT}
          position={[0, 0.012, 0]}
          scale={[1.45, 1.45, 1]}
        />
      ) : null}

      <group position={[0, lift, 0]}>
        {/* Feet and legs */}
        {[-0.12, 0.12].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh geometry={g.box} material={joint} position={[0, 0.04, 0.02]} scale={[0.16, 0.08, 0.24]} castShadow />
            <mesh geometry={g.cylinder} material={trim} position={[0, 0.18, 0]} scale={[0.11, 0.2, 0.11]} castShadow />
          </group>
        ))}
        {/* Torso */}
        <mesh geometry={g.robotBody} material={shell} position={[0, 0.53, 0]} castShadow />
        <mesh geometry={g.box} material={chest} position={[0, 0.58, 0.222]} scale={[0.28, 0.12, 0.012]} />
        <mesh geometry={g.box} material={joint} position={[0, 0.42, 0.222]} scale={[0.36, 0.035, 0.01]} />
        {/* Arms */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.36, 0.66, 0]} rotation={[0, 0, side * armTilt]}>
            <mesh geometry={g.sphere} material={joint} scale={[0.13, 0.13, 0.13]} />
            <mesh geometry={g.robotArm} material={trim} position={[0, -0.17, 0]} castShadow />
            <mesh geometry={g.sphere} material={joint} position={[0, -0.36, 0]} scale={[0.13, 0.13, 0.13]} />
          </group>
        ))}
        {/* Neck and head */}
        <mesh geometry={g.cylinder} material={joint} position={[0, 0.81, 0]} scale={[0.16, 0.07, 0.16]} />
        <mesh geometry={g.robotHead} material={shell} position={[0, 1.07, 0]} castShadow />
        <mesh geometry={g.box} material={visor} position={[0, 1.08, 0.245]} scale={[0.5, 0.26, 0.02]} />
        {state.eyes === 'off'
          ? [-0.11, 0.11].map((x) => (
              <mesh key={x} geometry={g.box} material={eyeMaterial} position={[x, 1.07, 0.257]} scale={[0.1, 0.02, 0.005]} />
            ))
          : [-0.11, 0.11].map((x) => (
              <mesh key={x} geometry={g.disc} material={eyeMaterial} position={[x, 1.09, 0.257]} scale={[0.1, 0.1, 1]} />
            ))}
        {/* Ear bolts carry the room accent so each robot reads as its room's agent */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            geometry={g.cylinder}
            material={chest}
            position={[side * 0.345, 1.07, 0]}
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.14, 0.05, 0.14]}
          />
        ))}
        {/* Antenna with status lamp */}
        <mesh geometry={g.cylinder} material={joint} position={[0, 1.38, 0]} scale={[0.03, 0.18, 0.03]} />
        <mesh geometry={g.sphere} material={lamp} position={[0, 1.5, 0]} scale={[0.11, 0.11, 0.11]} />
      </group>
    </group>
  )
}

function StatusGlyph({ state }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '14px',
        height: '14px',
        borderRadius: '999px',
        fontSize: '9px',
        fontWeight: 700,
        lineHeight: 1,
        color: state.kind === 'dormant' ? '#8a93a6' : '#0a0f1a',
        background: state.kind === 'dormant' ? 'transparent' : state.lamp,
        border: state.kind === 'dormant' ? '1px dashed #6b7385' : `1px solid ${state.lamp}`,
        flexShrink: 0,
      }}
    >
      {state.glyph}
    </span>
  )
}

/**
 * Label priority: hovered/selected shows the full name and status; otherwise
 * room robots show their name at normal zoom and bench robots their type.
 * Zoomed out, labels hide (the antenna lamp still shows status) so they
 * cannot crowd the room titles; they reappear on hover, keyboard focus or
 * selection.
 *
 * The label is bottom-anchored above the head and the status line stacks
 * above the name, so the name pill never moves under the pointer on hover.
 */
function RobotLabel({ agent, state, accent, selected, emphasized, labelTier, variant, onSelect, onHover }) {
  const dormant = state.kind === 'dormant'
  const hidden = labelTier === 'compact' && !emphasized
  const text = emphasized ? agent.name : variant === 'bench' ? agent.type : agent.name

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${agent.name} — ${state.label}`}
      aria-pressed={selected}
      title={`${agent.name} — ${state.label}`}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      style={{
        display: 'flex',
        flexDirection: 'column-reverse',
        alignItems: 'center',
        pointerEvents: hidden ? 'none' : 'auto',
        opacity: hidden ? 0 : 1,
        cursor: 'pointer',
        outline: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          fontFamily: LABEL_FONT,
          fontSize: '12px',
          fontWeight: 600,
          color: dormant && !emphasized ? '#b0b8c8' : '#eef3ff',
          background: selected ? 'rgba(14,24,46,0.95)' : 'rgba(7,11,22,0.88)',
          padding: text ? '2px 8px 2px 3px' : '2px',
          borderRadius: '999px',
          whiteSpace: 'nowrap',
          border: selected ? `1px solid ${accent}` : '1px solid rgba(255,255,255,0.14)',
          boxShadow: selected ? `0 0 0 2px ${accent}33` : 'none',
        }}
      >
        <StatusGlyph state={state} />
        {text}
      </div>
      {emphasized ? (
        <div
          style={{
            fontFamily: LABEL_FONT,
            fontSize: '10px',
            color: '#b4bdd0',
            marginBottom: '3px',
            padding: '1px 6px',
            borderRadius: '4px',
            background: 'rgba(7,11,22,0.78)',
            whiteSpace: 'nowrap',
          }}
        >
          {state.label}
        </div>
      ) : null}
    </div>
  )
}
