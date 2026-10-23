import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { LabKitContext, LabelPortalContext, createLabKit } from './labKit.js'
import { VIEW_FORWARD, VIEW_RIGHT, VIEW_UP } from './labLayout.js'

const CAMERA_DISTANCE = 60
const COMPACT_LABEL_ZOOM = 24
const LABEL_HEADROOM = 26
const MIN_POLAR_ANGLE = 0.12
const MAX_POLAR_ANGLE = Math.PI / 2 - 0.08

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

function clampTarget(target, object, bounds) {
  const padX = (bounds.maxX - bounds.minX) * 0.4
  const padZ = (bounds.maxZ - bounds.minZ) * 0.4
  const x = Math.min(bounds.maxX + padX, Math.max(bounds.minX - padX, target.x))
  const y = Math.min(bounds.maxY + 1.5, Math.max(-0.4, target.y))
  const z = Math.min(bounds.maxZ + padZ, Math.max(bounds.minZ - padZ, target.z))
  if (x === target.x && y === target.y && z === target.z) return
  object.position.x += x - target.x
  object.position.y += y - target.y
  object.position.z += z - target.z
  target.set(x, y, z)
}

/**
 * Orthographic camera that starts on the isometric frame and can orbit.
 * Uses the canvas camera directly: a second makeDefault camera remounts the
 * controls and drops their look-at point back to the world origin.
 * Frames `bounds` on mount and on reset. Resizes refit only until the user
 * orbits, pans, or zooms.
 */
export function IsoCameraRig({ bounds, resetToken, onLabelTierChange }) {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  const invalidate = useThree((state) => state.invalidate)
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
    const controls = controlsRef.current
    if (!controls) return
    controls.minZoom = fit.zoom * 0.35
    controls.maxZoom = fit.zoom * 12
    controls.minPolarAngle = MIN_POLAR_ANGLE
    controls.maxPolarAngle = MAX_POLAR_ANGLE
    const reset = appliedResetRef.current !== resetToken
    appliedResetRef.current = resetToken
    if (reset) userAdjustedRef.current = false
    if (!userAdjustedRef.current) {
      camera.position.set(...fit.position)
      camera.zoom = fit.zoom
      controls.target.set(...fit.target)
      camera.lookAt(...fit.target)
    } else {
      camera.zoom = Math.min(controls.maxZoom, Math.max(controls.minZoom, camera.zoom))
    }
    camera.near = 0.1
    camera.far = 500
    camera.updateProjectionMatrix()
    controls.update()
    reportTier(camera.zoom)
    invalidate()
  }, [camera, fit, resetToken, invalidate, reportTier])

  const handleChange = useCallback(() => {
    const controls = controlsRef.current
    if (!controls) return
    clampTarget(controls.target, controls.object, bounds)
    reportTier(controls.object.zoom)
  }, [bounds, reportTier])

  return (
    <OrbitControls
      ref={controlsRef}
      camera={camera}
      makeDefault
      enableRotate
      enablePan
      enableZoom
      enableDamping
      dampingFactor={0.12}
      zoomSpeed={0.85}
      rotateSpeed={0.85}
      zoomToCursor
      screenSpacePanning
      minPolarAngle={MIN_POLAR_ANGLE}
      maxPolarAngle={MAX_POLAR_ANGLE}
      onStart={() => {
        userAdjustedRef.current = true
      }}
      onChange={handleChange}
    />
  )
}

export function LabKitProvider({ children }) {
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
