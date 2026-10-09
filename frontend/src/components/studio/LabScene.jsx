import { Canvas, useThree } from '@react-three/fiber'
import { MapControls, OrthographicCamera } from '@react-three/drei'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Object3D } from 'three'
import { LabKitContext, LabelPortalContext, createLabKit } from './labKit.js'
import { FLOOR_Y, SERVER_ROOM, VIEW_FORWARD, VIEW_RIGHT, VIEW_UP } from './labLayout.js'
import { Robot } from './Robot.jsx'
import {
  BaseFloor,
  Cabinet,
  CameraRig,
  ChargingPad,
  Easel,
  LoungeSeat,
  PatchRack,
  Plant,
  Room,
  ServerRack,
  Walkway,
  Workstation,
} from './Room.jsx'

const ROOM_ACCENTS = {
  router: { floor: '#1d2b48', wall: '#2a3a5f', accent: '#5fb8ff' },
  chat: { floor: '#1b2a4c', wall: '#283d6a', accent: '#7aa2ff' },
  image: { floor: '#261e42', wall: '#362b5c', accent: '#b58bff' },
  video: { floor: '#16302f', wall: '#21494a', accent: '#5fe0d0' },
}
const SERVER_ACCENT = { floor: '#1a2234', wall: '#27324b', accent: '#8fb3ff' }
const BAY_ACCENT = { floor: '#1a2030', wall: '#272e3e', accent: '#8a93a6' }
const BENCH_ACCENT = '#9aa3b5'
const FLOOR_ACCENT = '#4f7fd6'

const ROOM_TITLES = {
  router: 'Central Command',
  chat: 'Chat Hub',
  image: 'Creative Studio',
  video: 'Video Studio',
}

const PROVIDER_ACCENTS = { AGNES: '#5fe0d0', PUTER: '#b58bff' }

function accentFor(agentId) {
  return ROOM_ACCENTS[agentId] ?? ROOM_ACCENTS.router
}

const CAMERA_DISTANCE = 60
// Robots face the camera's horizontal direction.
const FACE_CAMERA = Math.atan2(-VIEW_FORWARD[0], -VIEW_FORWARD[2])
const COMPACT_LABEL_ZOOM = 24
const LABEL_HEADROOM = 26

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/**
 * Orthographic zoom + target that frames `bounds` inside a width x height
 * viewport. Padding is in pixels; the top gets extra room for the HTML labels
 * that sit above the highest robots.
 */
function computeFit(bounds, width, height) {
  let minR = Infinity
  let maxR = -Infinity
  let minU = Infinity
  let maxU = -Infinity
  for (const x of [bounds.minX, bounds.maxX]) {
    for (const y of [0, bounds.maxY]) {
      for (const z of [bounds.minZ, bounds.maxZ]) {
        const r = dot([x, y, z], VIEW_RIGHT)
        const u = dot([x, y, z], VIEW_UP)
        minR = Math.min(minR, r)
        maxR = Math.max(maxR, r)
        minU = Math.min(minU, u)
        maxU = Math.max(maxU, u)
      }
    }
  }
  const pad = Math.min(32, Math.max(10, Math.min(width, height) * 0.04))
  const padTop = pad + LABEL_HEADROOM
  const zoom = Math.max(
    4,
    Math.min((width - pad * 2) / (maxR - minR), (height - pad - padTop) / (maxU - minU)),
  )
  const cr = (minR + maxR) / 2
  // Shift the view up so the content's center lands below the canvas center.
  const cu = (minU + maxU) / 2 + (padTop - pad) / 2 / zoom
  const center = [0, 1, 2].map((i) => VIEW_RIGHT[i] * cr + VIEW_UP[i] * cu)
  const t = -center[1] / VIEW_FORWARD[1]
  const target = center.map((v, i) => v + VIEW_FORWARD[i] * t)
  const position = target.map((v, i) => v - VIEW_FORWARD[i] * CAMERA_DISTANCE)
  return { zoom, target, position }
}

/**
 * Isometric orthographic camera. Frames the whole lab on mount and on reset.
 * Viewport resizes refit only until the user pans or zooms, so a resize never
 * discards their view. Pan is clamped to the lab footprint and zoom is
 * bounded relative to the fitted zoom.
 */
function IsoCameraRig({ bounds, resetToken, onLabelTierChange }) {
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
  const cameraRef = useRef(null)
  const controlsRef = useRef(null)
  const tierRef = useRef(null)
  const userAdjustedRef = useRef(false)
  const appliedResetRef = useRef(null)

  const { minX, maxX, minZ, maxZ, maxY } = bounds
  const fit = useMemo(
    () => computeFit({ minX, maxX, minZ, maxZ, maxY }, size.width, size.height),
    [minX, maxX, minZ, maxZ, maxY, size.width, size.height],
  )

  const reportTier = useCallback(
    (zoom) => {
      const tier = zoom < COMPACT_LABEL_ZOOM ? 'compact' : 'full'
      if (tier !== tierRef.current) {
        tierRef.current = tier
        onLabelTierChange(tier)
      }
    },
    [onLabelTierChange],
  )

  useLayoutEffect(() => {
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!camera || !controls) return
    controls.minZoom = fit.zoom * 0.85
    controls.maxZoom = fit.zoom * 4
    const reset = appliedResetRef.current !== resetToken
    appliedResetRef.current = resetToken
    if (reset) userAdjustedRef.current = false
    if (!userAdjustedRef.current) {
      camera.position.set(...fit.position)
      camera.zoom = fit.zoom
      controls.target.set(...fit.target)
    } else {
      camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom))
    }
    camera.updateProjectionMatrix()
    controls.update()
    reportTier(camera.zoom)
    invalidate()
  }, [fit, resetToken, invalidate, reportTier])

  const handleChange = useCallback(() => {
    const controls = controlsRef.current
    if (!controls) return
    const { target, object } = controls
    const x = Math.min(bounds.maxX, Math.max(bounds.minX, target.x))
    const z = Math.min(bounds.maxZ, Math.max(bounds.minZ, target.z))
    if (x !== target.x || z !== target.z) {
      object.position.x += x - target.x
      object.position.z += z - target.z
      target.x = x
      target.z = z
    }
    reportTier(object.zoom)
  }, [bounds, reportTier])

  return (
    <>
      <OrthographicCamera
        ref={cameraRef}
        makeDefault
        manual
        near={1}
        far={200}
        left={size.width / -2}
        right={size.width / 2}
        top={size.height / 2}
        bottom={size.height / -2}
      />
      <MapControls
        ref={controlsRef}
        makeDefault
        enableRotate={false}
        enableDamping
        dampingFactor={0.12}
        zoomSpeed={0.8}
        screenSpacePanning={false}
        onStart={() => {
          userAdjustedRef.current = true
        }}
        onChange={handleChange}
      />
    </>
  )
}

function Lighting({ rooms, bounds, compact }) {
  const center = [(bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2]
  const reach = Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 + 1.5
  const sunTarget = useMemo(() => new Object3D(), [])
  return (
    <>
      <hemisphereLight args={['#a9bcec', '#0a1020', 1.0]} />
      <ambientLight intensity={0.3} />
      <primitive object={sunTarget} position={center} />
      <directionalLight
        position={[center[0] + 10, 18, center[2] + 8]}
        target={sunTarget}
        intensity={1.45}
        castShadow={!compact}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
      />
      <directionalLight position={[center[0] - 14, 10, center[2] - 12]} intensity={0.4} color="#8a96ff" />
      {[...rooms.map((room) => ({ id: room.agentId, position: room.position, color: accentFor(room.agentId).accent })),
        { id: 'server', position: SERVER_ROOM.position, color: SERVER_ACCENT.accent }].map((light) => (
        <pointLight
          key={light.id}
          position={[light.position[0], 2.6, light.position[2] + 0.4]}
          color={light.color}
          intensity={4}
          distance={6}
          decay={2}
        />
      ))}
    </>
  )
}

/** Furniture tied to the agent's real `type`; unknown types get the base workstation only. */
function RoomFurniture({ room, doors, compact }) {
  const accent = accentFor(room.agentId).accent
  const sideDoor = doors.includes('-x')
  const half = room.width / 2
  const { desk } = room.workstation
  const type = room.agent.type
  return (
    <group position={[0, FLOOR_Y, 0]}>
      <Workstation position={desk.position} width={desk.width} accent={accent} />
      {type === 'router' ? (
        <PatchRack position={[-half + 0.5, 0, desk.position[2] - 0.05]} accent={accent} />
      ) : (
        <Cabinet position={[-half + 0.4, 0, sideDoor ? -1.45 : -0.9]} accent={accent} />
      )}
      {type === 'image' ? <Easel position={[-1.2, 0, 1.3]} rotationY={FACE_CAMERA} accent={accent} /> : null}
      {type === 'video' ? <CameraRig position={[-1.2, 0, 1.3]} rotationY={0.8} accent={accent} /> : null}
      {type === 'chat' ? <LoungeSeat position={[-1.85, 0, 1.25]} rotationY={Math.PI / 2} accent={accent} /> : null}
      {!compact && type === 'router' ? <Plant position={[half - 0.45, 0, -half + 0.45]} /> : null}
    </group>
  )
}

function SceneContents({ layout, selectedAgentId, onSelect, labelTier }) {
  const size = useThree((state) => state.size)
  const compact = size.width < 640 || size.height < 360
  const { rooms, walkways, doors, bench, unassigned, bay, racks, bounds, corridors } = layout
  const groundCenter = [(bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2]

  return (
    <>
      <Lighting rooms={rooms} bounds={bounds} compact={compact} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[groundCenter[0], -0.2, groundCenter[2]]}>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color="#070b16" roughness={1} />
      </mesh>
      <BaseFloor bounds={bounds} corridors={corridors} accent={FLOOR_ACCENT} />
      {compact
        ? null
        : [
            [bounds.minX + 0.35, bounds.maxZ - 0.35],
            [bounds.maxX - 0.35, bounds.minZ + 0.35],
          ].map(([x, z]) => <Plant key={`${x},${z}`} position={[x, 0, z]} />)}

      {walkways.map((walkway) => (
        <Walkway key={walkway.id} walkway={walkway} accent={accentFor(walkway.exit.roomId).accent} />
      ))}

      {rooms.map((room) => {
        const accent = accentFor(room.agentId)
        const roomDoors = doors[room.agentId] ?? []
        return (
          <group key={room.agentId}>
            <Room
              position={room.position}
              accent={accent}
              title={ROOM_TITLES[room.agentId] ?? room.agent.name}
              width={room.width}
              depth={room.depth}
              doors={roomDoors}
              labelTier={labelTier}
            >
              <RoomFurniture room={room} doors={roomDoors} compact={compact} />
            </Room>
            <Robot
              agent={room.agent}
              position={room.workstation.robot.map((v, i) => v + room.position[i])}
              rotationY={FACE_CAMERA}
              accent={accent.accent}
              selected={selectedAgentId === room.agentId}
              onSelect={onSelect}
              labelTier={labelTier}
            />
          </group>
        )
      })}

      {bay ? (
        <group>
          <Room
            position={bay.position}
            accent={BAY_ACCENT}
            title={bay.title}
            compactTitle={bay.compactTitle}
            width={bay.width}
            depth={bay.depth}
            labelTier={labelTier}
          >
            {[...bench, ...unassigned].map(({ agent, position }) => (
              <ChargingPad
                key={agent.id}
                position={[position[0] - bay.position[0], FLOOR_Y, position[2] - bay.position[2]]}
              />
            ))}
          </Room>
          {[...bench, ...unassigned].map(({ agent, position }) => (
            <Robot
              key={agent.id}
              agent={agent}
              position={[position[0], position[1] + 0.05, position[2]]}
              rotationY={FACE_CAMERA}
              accent={BENCH_ACCENT}
              selected={selectedAgentId === agent.id}
              onSelect={onSelect}
              labelTier={labelTier}
              variant="bench"
            />
          ))}
        </group>
      ) : null}

      <Room
        position={SERVER_ROOM.position}
        accent={SERVER_ACCENT}
        title="Server Room"
        width={SERVER_ROOM.width}
        depth={SERVER_ROOM.depth}
        labelTier={labelTier}
      >
        {racks.map(({ service, position }) => (
          <ServerRack
            key={service.id}
            position={position}
            label={service.name}
            accent={PROVIDER_ACCENTS[service.providerCode] ?? '#5fb8ff'}
            showLabel={labelTier === 'full'}
          />
        ))}
      </Room>
    </>
  )
}

function LabKitProvider({ children }) {
  const gl = useThree((state) => state.gl)
  const kit = useMemo(() => createLabKit(), [])
  useEffect(() => () => kit.dispose(), [kit])
  // drei <Html> otherwise switches its mount node to `events.connected` after
  // the first render; the root it tears down can wipe the new label's content.
  const labelPortal = useMemo(() => ({ current: gl.domElement.parentNode }), [gl])
  return (
    <LabKitContext.Provider value={kit}>
      <LabelPortalContext.Provider value={labelPortal}>{children}</LabelPortalContext.Provider>
    </LabKitContext.Provider>
  )
}

export function LabScene({ layout, selectedAgentId, onSelect, tabHidden, resetToken }) {
  const [labelTier, setLabelTier] = useState('full')
  return (
    <Canvas
      flat
      shadows="percentage"
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      onCreated={({ gl }) => {
        gl.setClearColor('#070b16')
      }}
      frameloop={tabHidden ? 'never' : 'demand'}
      fallback={<div className="p-4 text-sm text-white/70">WebGL is not available in this browser.</div>}
    >
      <IsoCameraRig bounds={layout.bounds} resetToken={resetToken} onLabelTierChange={setLabelTier} />
      <LabKitProvider>
        <SceneContents
          layout={layout}
          selectedAgentId={selectedAgentId}
          onSelect={onSelect}
          labelTier={labelTier}
        />
      </LabKitProvider>
    </Canvas>
  )
}
