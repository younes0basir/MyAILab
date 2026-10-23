import { Canvas, useThree } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import { Component, Suspense, useMemo, useState } from 'react'
import { Box3, Group, Object3D } from 'three'
import { FACE_CAMERA } from './labLayout.js'
import {
  OFFICE_ANCHORS,
  OFFICE_MODEL_URL,
  OFFICE_ROBOT_SCALE,
  OFFICE_ROOT,
  SERVER_CORNER,
  isHiddenOfficeItem,
} from './officeLayout.js'
import { Robot } from './Robot.jsx'
import { RoomTitle } from './Room.jsx'
import { IsoCameraRig, LabKitProvider } from './sceneShell.jsx'
import { BENCH_ACCENT, accentFor } from './sceneTheme.js'

// The asset uses neither Draco nor Meshopt; skip loading their decoders.
const USE_DRACO = false
const USE_MESHOPT = false
useGLTF.preload(OFFICE_MODEL_URL, USE_DRACO, USE_MESHOPT)

const STANDBY_ACCENT = '#8a93a6'
const SERVER_ACCENT = '#8fb3ff'
/** Tallest employee (presenting worker). Walls are higher, so this rarely changes the fit. */
const EMPLOYEE_TOP = 1.86

/**
 * Catches GLB load/parse failures and WebGL errors raised by the Canvas. The
 * failed request is evicted from drei's loader cache so a later mount retries.
 */
class OfficeBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Office scene failed', error)
    useGLTF.clear(OFFICE_MODEL_URL)
    this.props.onError(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Deep-clones a worker group. Geometry and materials stay shared with the
 * cached GLTF; only the clone's transform is reset so the caller can place it.
 * The source group is not reparented or renamed.
 */
function cloneOfficeWorker(source, agentId) {
  const copy = source.clone(true)
  copy.name = `employee-${agentId}`
  copy.position.set(0, 0, 0)
  copy.rotation.set(0, 0, 0)
  copy.scale.set(1, 1, 1)
  copy.traverse((object) => {
    if (object === copy) return
    if (object.name) object.name = `employee-${agentId}/${object.name}`
    if (object.isMesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })
  return copy
}

/**
 * Builds the visible office from the cached GLTF without mutating it: each
 * kept top-level item is cloned (geometry and materials stay shared), so
 * hiding workers, the ceiling, or a cleared chair never touches the cache.
 * Worker clones for runtime agents are returned separately and are not added
 * to the furniture group.
 */
function useOffice(stations) {
  const { scene } = useGLTF(OFFICE_MODEL_URL, USE_DRACO, USE_MESHOPT)
  return useMemo(() => {
    const root = scene.getObjectByName(OFFICE_ROOT)
    if (!root) throw new Error(`Office model has no "${OFFICE_ROOT}" root`)
    const names = new Set(root.children.map((item) => item.name))
    const missing = OFFICE_ANCHORS.filter((name) => !names.has(name))
    if (missing.length > 0) throw new Error(`Office model is missing ${missing.join(', ')}`)

    const workers = new Map()
    const cleared = new Set()
    for (const station of stations) {
      const source = station.worker ? root.getObjectByName(station.worker) : null
      if (station.agent.runtime === 'active' && source?.isObject3D) {
        workers.set(station.agent.id, cloneOfficeWorker(source, station.agent.id))
      } else {
        for (const name of station.clears) cleared.add(name)
      }
    }

    root.updateWorldMatrix(true, false)
    const office = new Group()
    office.applyMatrix4(root.matrixWorld)
    for (const item of root.children) {
      if (isHiddenOfficeItem(item.name, cleared)) continue
      const copy = item.clone()
      const floorTile = (item.name ?? '').includes('floor-tile')
      copy.traverse((object) => {
        if (object.isMesh) {
          object.castShadow = !floorTile
          object.receiveShadow = true
        }
      })
      office.add(copy)
    }

    const box = new Box3().setFromObject(office)
    const bounds = {
      minX: box.min.x,
      maxX: box.max.x,
      minZ: box.min.z,
      maxZ: box.max.z,
      maxY: Math.max(box.max.y, EMPLOYEE_TOP),
    }
    return { office, bounds, workers }
  }, [scene, stations])
}

function Lighting({ bounds, compact }) {
  const center = [(bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2]
  const reach = Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) / 2 + 1
  const sunTarget = useMemo(() => new Object3D(), [])
  return (
    <>
      <hemisphereLight args={['#e4ebff', '#3a4358', 1.15]} />
      <ambientLight intensity={0.35} />
      <primitive object={sunTarget} position={center} />
      <directionalLight
        position={[center[0] + 8, 16, center[2] + 10]}
        target={sunTarget}
        intensity={1.5}
        castShadow={!compact}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
      />
      <directionalLight position={[center[0] - 12, 9, center[2] - 10]} intensity={0.35} color="#8a96ff" />
    </>
  )
}

function OfficeContents({ layout, services, selectedAgentId, onSelect, resetToken }) {
  const size = useThree((state) => state.size)
  const compact = size.width < 640 || size.height < 360
  const [labelTier, setLabelTier] = useState('full')
  const { stations, standby, standbyZone } = layout
  const { office, bounds, workers } = useOffice(stations)
  const providerNames = services.map((service) => service.name).join(' · ')

  return (
    <>
      <IsoCameraRig bounds={bounds} resetToken={resetToken} onLabelTierChange={setLabelTier} />
      <Lighting bounds={bounds} compact={compact} />
      <primitive object={office} />

      {stations.map(({ agent, position, rotationY, height }) => {
        const employee = agent.runtime === 'active' ? workers.get(agent.id) : null
        return (
          <Robot
            key={agent.id}
            agent={agent}
            position={position}
            rotationY={employee ? rotationY : FACE_CAMERA}
            scale={OFFICE_ROBOT_SCALE}
            accent={accentFor(agent.id).accent}
            selected={selectedAgentId === agent.id}
            onSelect={onSelect}
            labelTier={labelTier}
            figure={employee ?? null}
            figureHeight={height}
          />
        )
      })}
      {standby.map(({ agent, position }) => (
        <Robot
          key={agent.id}
          agent={agent}
          position={position}
          rotationY={FACE_CAMERA}
          scale={OFFICE_ROBOT_SCALE}
          accent={BENCH_ACCENT}
          selected={selectedAgentId === agent.id}
          onSelect={onSelect}
          labelTier={labelTier}
          variant="bench"
        />
      ))}

      {standbyZone ? (
        <RoomTitle
          title={labelTier === 'compact' ? standbyZone.compactTitle : standbyZone.title}
          accent={STANDBY_ACCENT}
          position={standbyZone.labelPosition}
          compact={labelTier === 'compact'}
        />
      ) : null}
      {providerNames ? (
        <RoomTitle
          title={labelTier === 'compact' ? 'Providers' : `Providers · ${providerNames}`}
          accent={SERVER_ACCENT}
          position={SERVER_CORNER.labelPosition}
          compact={labelTier === 'compact'}
        />
      ) : null}
    </>
  )
}

/**
 * Agent World inside the office GLB. Runtime agents at a known desk are
 * clones of the baked workers; configured and unplaced agents stay procedural
 * robots. `onError` fires when the model or WebGL fails so the caller can
 * fall back to the procedural lab.
 */
function OfficeLoading() {
  return (
    <Html center>
      <div style={{ color: 'rgba(255,255,255,0.75)', fontSize: 14 }}>Loading office model…</div>
    </Html>
  )
}

export function OfficeScene({ layout, services, selectedAgentId, onSelect, tabHidden, resetToken, onError }) {
  return (
    <OfficeBoundary onError={onError}>
      <Canvas
        orthographic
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
        <LabKitProvider>
          {/* R3F errors raised while loading/parsing the GLB stay inside Canvas. */}
          <OfficeBoundary onError={onError}>
            <Suspense fallback={<OfficeLoading />}>
              <OfficeContents
                layout={layout}
                services={services}
                selectedAgentId={selectedAgentId}
                onSelect={onSelect}
                resetToken={resetToken}
              />
            </Suspense>
          </OfficeBoundary>
        </LabKitProvider>
      </Canvas>
    </OfficeBoundary>
  )
}
