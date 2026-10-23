#!/usr/bin/env node
/**
 * Read-only GLB inspector. Parses the glTF JSON chunk directly (no loader, no
 * DOM) and uses three's math classes for world transforms and bounds.
 *
 *   node scripts/inspect-glb.mjs <file.glb> [out.json]
 *
 * Writes a compact JSON inventory (no binary data). The GLB is never written.
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { Box3, Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { categoryOf, kindOf } from './glbCategories.mjs'

const [, , inputPath, outputPath] = process.argv
if (!inputPath) {
  console.error('usage: node scripts/inspect-glb.mjs <file.glb> [out.json]')
  process.exit(1)
}

const bytes = readFileSync(inputPath)
if (bytes.toString('ascii', 0, 4) !== 'glTF') throw new Error('Not a binary glTF file')
const jsonLength = bytes.readUInt32LE(12)
if (bytes.readUInt32LE(16) !== 0x4e4f534a) throw new Error('First GLB chunk is not JSON')
const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength))

const round = (v) => Math.round(v * 1000) / 1000
const vec = (v) => [round(v.x), round(v.y), round(v.z)]

// Normalized integer accessors (KHR_mesh_quantization) store min/max in raw units.
const NORMALIZED_DIVISOR = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }
function positionBox(meshIndex) {
  const box = new Box3()
  for (const primitive of gltf.meshes[meshIndex].primitives) {
    const accessor = gltf.accessors[primitive.attributes.POSITION]
    const divisor = accessor.normalized ? NORMALIZED_DIVISOR[accessor.componentType] ?? 1 : 1
    box.expandByPoint(new Vector3(...accessor.min.map((v) => v / divisor)))
    box.expandByPoint(new Vector3(...accessor.max.map((v) => v / divisor)))
  }
  return box
}

function localMatrix(node) {
  if (node.matrix) return new Matrix4().fromArray(node.matrix)
  return new Matrix4().compose(
    new Vector3(...(node.translation ?? [0, 0, 0])),
    new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
    new Vector3(...(node.scale ?? [1, 1, 1])),
  )
}

function transformOf(matrix) {
  const position = new Vector3()
  const quaternion = new Quaternion()
  const scale = new Vector3()
  matrix.decompose(position, quaternion, scale)
  // YXZ so a pure turn about +Y reads as yaw (180°) instead of (180, 0, 180).
  const euler = new Euler().setFromQuaternion(quaternion, 'YXZ')
  const deg = (r) => round((r * 180) / Math.PI)
  return { position: vec(position), rotationDeg: [deg(euler.x), deg(euler.y), deg(euler.z)], scale: vec(scale) }
}

const meshUsers = new Map()
gltf.nodes.forEach((node) => {
  if (node.mesh !== undefined) meshUsers.set(node.mesh, (meshUsers.get(node.mesh) ?? 0) + 1)
})

const parentOf = new Map()
gltf.nodes.forEach((node, index) => (node.children ?? []).forEach((child) => parentOf.set(child, index)))

/** Recursively describe a node; returns its world bounds alongside. */
function describe(index, parentWorld, depth) {
  const node = gltf.nodes[index]
  const world = parentWorld.clone().multiply(localMatrix(node))
  const bounds = new Box3()
  let meshCount = 0
  const out = { index, name: node.name ?? null }
  if (node.mesh !== undefined) {
    const mesh = gltf.meshes[node.mesh]
    bounds.union(positionBox(node.mesh).applyMatrix4(world))
    meshCount += 1
    out.mesh = {
      index: node.mesh,
      name: mesh.name ?? null,
      materials: mesh.primitives.map((p) => gltf.materials[p.material]?.name ?? null),
      sharedWithNodes: meshUsers.get(node.mesh) - 1,
    }
  }
  if (node.skin !== undefined) out.skin = node.skin
  if (node.camera !== undefined) out.camera = node.camera
  if (node.extensions?.KHR_lights_punctual) out.light = node.extensions.KHR_lights_punctual.light
  const children = (node.children ?? []).map((child) => describe(child, world, depth + 1))
  for (const child of children) {
    meshCount += child.meshCount
    if (!child.bounds.isEmpty()) bounds.union(child.bounds)
  }
  return {
    out: {
      ...out,
      local: transformOf(localMatrix(node)),
      ...(depth <= 1 ? { world: transformOf(world) } : {}),
      ...(bounds.isEmpty() ? {} : { bounds: boxJson(bounds) }),
      ...(children.length ? { children: children.map((c) => c.out) } : {}),
    },
    bounds,
    meshCount,
  }
}

function boxJson(box) {
  const size = box.getSize(new Vector3())
  return { min: vec(box.min), max: vec(box.max), size: vec(size) }
}

const scene = gltf.scenes[gltf.scene ?? 0]
const roots = scene.nodes.map((index) => describe(index, new Matrix4(), 0))
const sceneBounds = new Box3()
roots.forEach((root) => sceneBounds.union(root.bounds))

// Top-level items are the children of the single scene root.
const itemNodes = roots.length === 1 ? roots[0].out.children ?? [] : roots.map((r) => r.out)
const items = itemNodes.map((item) => {
  const kind = kindOf(item.name)
  return {
    index: item.index,
    name: item.name,
    kind,
    category: categoryOf(kind),
    world: item.world,
    bounds: item.bounds,
    parts: (item.children ?? []).map((part) => ({
      index: part.index,
      name: part.name,
      mesh: part.mesh?.name ?? null,
      materials: part.mesh?.materials ?? [],
      meshSharedWithNodes: part.mesh?.sharedWithNodes ?? 0,
      ...(part.children ? { children: part.children.length } : {}),
    })),
  }
})

const categoryCounts = {}
for (const item of items) categoryCounts[item.category] = (categoryCounts[item.category] ?? 0) + 1

const maxDepth = (node, d = 0) => Math.max(d, ...(node.children ?? []).map((c) => maxDepth(c, d + 1)))
const parentName = (index) => gltf.nodes[parentOf.get(index)]?.name ?? null

const workers = items
  .filter((item) => item.category === 'worker')
  .map((item) => ({
    index: item.index,
    name: item.name,
    parent: parentName(item.index),
    position: item.world.position,
    rotationYDeg: item.world.rotationDeg[1],
    size: item.bounds?.size ?? null,
    parts: item.parts.length,
    skinned: false,
  }))

const inventory = {
  source: {
    file: basename(inputPath),
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    generator: gltf.asset?.generator ?? null,
    gltfVersion: gltf.asset?.version ?? null,
    copyright: gltf.asset?.copyright ?? null,
    extras: gltf.asset?.extras ?? null,
  },
  extensionsUsed: gltf.extensionsUsed ?? [],
  extensionsRequired: gltf.extensionsRequired ?? [],
  counts: {
    scenes: gltf.scenes?.length ?? 0,
    nodes: gltf.nodes?.length ?? 0,
    meshes: gltf.meshes?.length ?? 0,
    primitives: (gltf.meshes ?? []).reduce((n, m) => n + m.primitives.length, 0),
    materials: gltf.materials?.length ?? 0,
    textures: gltf.textures?.length ?? 0,
    images: gltf.images?.length ?? 0,
    animations: gltf.animations?.length ?? 0,
    skins: gltf.skins?.length ?? 0,
    cameras: gltf.cameras?.length ?? 0,
    lights: gltf.extensions?.KHR_lights_punctual?.lights?.length ?? 0,
    topLevelItems: items.length,
    hierarchyDepth: Math.max(...roots.map((r) => maxDepth(r.out))),
  },
  scene: { name: scene.name ?? null, roots: roots.map((r) => ({ index: r.out.index, name: r.out.name })) },
  units: 'glTF metres, +Y up',
  bounds: boxJson(sceneBounds),
  materials: (gltf.materials ?? []).map((m) => ({
    name: m.name ?? null,
    baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? null,
    metallic: m.pbrMetallicRoughness?.metallicFactor ?? null,
    roughness: m.pbrMetallicRoughness?.roughnessFactor ?? null,
    baseColorTexture: m.pbrMetallicRoughness?.baseColorTexture?.index ?? null,
    emissiveFactor: m.emissiveFactor ?? null,
  })),
  images: (gltf.images ?? []).map((image) => ({
    name: image.name ?? null,
    mimeType: image.mimeType ?? null,
    bytes: image.bufferView !== undefined ? gltf.bufferViews[image.bufferView].byteLength : null,
  })),
  samplers: gltf.samplers ?? [],
  animations: (gltf.animations ?? []).map((a) => ({ name: a.name ?? null, channels: a.channels.length })),
  skins: (gltf.skins ?? []).map((s) => ({ name: s.name ?? null, joints: s.joints.length })),
  cameras: gltf.cameras ?? [],
  categoryCounts,
  workers,
  workerAssessment: {
    separateTopLevelNodes: workers.length > 0,
    workerNodeCount: workers.length,
    skins: gltf.skins?.length ?? 0,
    animationClips: gltf.animations?.length ?? 0,
    independentlyPoseable: (gltf.skins?.length ?? 0) > 0,
    note:
      workers.length === 0
        ? 'No worker-named top-level nodes. A name match is not required to decide this; none were found.'
        : (gltf.skins?.length ?? 0) === 0
          ? 'Worker-named items are separate top-level groups with baked static poses and no skins or clips. They are not independently poseable characters.'
          : 'Worker-named items have skins; inspect clips, bind poses, and visual identity before reuse.',
  },
  items,
}

// Keep numeric vectors on one line so the inventory stays reviewable.
const json = `${JSON.stringify(inventory, null, 1).replace(/\[\s+(-?[\d.e+-]+(?:,\s+-?[\d.e+-]+)*)\s+\]/g, (_, body) => `[${body.replace(/\s+/g, '')}]`)}\n`
if (outputPath) {
  writeFileSync(outputPath, json)
  console.log(`Wrote ${outputPath} (${items.length} items, ${workers.length} workers)`)
} else {
  process.stdout.write(json)
}
