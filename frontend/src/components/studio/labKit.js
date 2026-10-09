import { createContext, useContext } from 'react'
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

function createBlobShadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(0,0,0,0.75)')
  gradient.addColorStop(0.55, 'rgba(0,0,0,0.35)')
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return new CanvasTexture(canvas)
}

function createGridGeometry(width, depth, step) {
  const points = []
  for (let x = -width / 2 + step; x < width / 2 - 1e-6; x += step) {
    points.push(x, 0, -depth / 2, x, 0, depth / 2)
  }
  for (let z = -depth / 2 + step; z < depth / 2 - 1e-6; z += step) {
    points.push(-width / 2, 0, z, width / 2, 0, z)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  return geometry
}

/**
 * Shared geometry/material kit for the lab scene. Every repeated object
 * (furniture, robots, platforms) reuses these instances; `dispose()` frees
 * them when the scene unmounts.
 */
export function createLabKit() {
  const geometries = {
    box: new BoxGeometry(1, 1, 1),
    cylinder: new CylinderGeometry(0.5, 0.5, 1, 20),
    sphere: new SphereGeometry(0.5, 16, 12),
    disc: new CircleGeometry(0.5, 32),
    ring: new RingGeometry(0.42, 0.5, 48),
    plane: new PlaneGeometry(1, 1),
    robotBody: new RoundedBoxGeometry(0.58, 0.5, 0.44, 3, 0.12),
    robotHead: new RoundedBoxGeometry(0.66, 0.46, 0.5, 3, 0.14),
    robotArm: new CapsuleGeometry(0.06, 0.24, 4, 8),
  }
  const blobTexture = createBlobShadowTexture()
  const cache = new Map()

  function cached(key, create) {
    let value = cache.get(key)
    if (!value) {
      value = create()
      cache.set(key, value)
    }
    return value
  }

  return {
    geometries,

    /** Lit material; identical parameters share one instance. */
    std(color, { emissive = '#000000', emissiveIntensity = 0, roughness = 0.7, metalness = 0.1, opacity = 1 } = {}) {
      const key = `std|${color}|${emissive}|${emissiveIntensity}|${roughness}|${metalness}|${opacity}`
      return cached(
        key,
        () =>
          new MeshStandardMaterial({
            color,
            emissive,
            emissiveIntensity,
            roughness,
            metalness,
            transparent: opacity < 1,
            opacity,
            depthWrite: opacity >= 1,
          }),
      )
    },

    /** Unlit material for glows, rings and screens. */
    basic(color, { opacity = 1 } = {}) {
      return cached(
        `basic|${color}|${opacity}`,
        () =>
          new MeshBasicMaterial({
            color,
            transparent: opacity < 1,
            opacity,
            depthWrite: opacity >= 1,
          }),
      )
    },

    line(color, opacity) {
      return cached(
        `line|${color}|${opacity}`,
        () => new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      )
    },

    floorGrid(width, depth, step = 0.5) {
      return cached(`grid|${width}|${depth}|${step}`, () => createGridGeometry(width, depth, step))
    },

    blobShadow() {
      return cached(
        'blobShadow',
        () => new MeshBasicMaterial({ map: blobTexture, transparent: true, depthWrite: false }),
      )
    },

    hitArea() {
      return cached('hitArea', () => new MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
    },

    dispose() {
      Object.values(geometries).forEach((geometry) => geometry.dispose())
      cache.forEach((resource) => resource.dispose())
      cache.clear()
      blobTexture.dispose()
    },
  }
}

export const LabKitContext = createContext(null)

export function useLabKit() {
  const kit = useContext(LabKitContext)
  if (!kit) throw new Error('useLabKit must be used inside the lab scene')
  return kit
}

/** Stable DOM node (ref object) that every drei <Html> label mounts into. */
export const LabelPortalContext = createContext(undefined)

export function useLabelPortal() {
  return useContext(LabelPortalContext)
}
