import { Canvas, useThree } from '@react-three/fiber'
import { useMemo, useState } from 'react'
import { Object3D } from 'three'
import { FACE_CAMERA, FLOOR_Y, SERVER_ROOM } from './labLayout.js'
import { Robot } from './Robot.jsx'
import { IsoCameraRig, LabKitProvider } from './sceneShell.jsx'
import { BENCH_ACCENT, PROVIDER_ACCENTS, accentFor } from './sceneTheme.js'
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

const SERVER_ACCENT = { floor: '#1a2234', wall: '#27324b', accent: '#8fb3ff' }
const BAY_ACCENT = { floor: '#1a2030', wall: '#272e3e', accent: '#8a93a6' }
const FLOOR_ACCENT = '#4f7fd6'

const ROOM_TITLES = {
  router: 'Central Command',
  chat: 'Chat Hub',
  image: 'Creative Studio',
  video: 'Video Studio',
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

export function LabScene({ layout, selectedAgentId, onSelect, tabHidden, resetToken }) {
  const [labelTier, setLabelTier] = useState('full')
  return (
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
