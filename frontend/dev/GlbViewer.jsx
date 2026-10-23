/**
 * Dev-only GLB inspection viewer: /dev/glb-viewer.html?src=/models/open-plan-office.glb
 *
 * Not part of the production build (only index.html is a Rollup input). It
 * mutates visibility on its own loaded copy of the scene, which is fine here
 * because nothing else in this page shares the GLTF cache.
 */
import { Canvas } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import { StrictMode, Suspense, useLayoutEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Box3, Box3Helper, Color, Vector3 } from 'three'
import { categoryOf, kindOf } from '../scripts/glbCategories.mjs'

const SRC = new URLSearchParams(window.location.search).get('src') ?? '/models/open-plan-office.glb'
const fmt = (v) => v.toArray().map((n) => n.toFixed(2)).join(', ')

/** Top-level items are the children of the single scene root group. */
function useItems(scene) {
  return useMemo(() => {
    const root = scene.children.length === 1 ? scene.children[0] : scene
    scene.updateMatrixWorld(true)
    return root.children.map((object) => {
      const kind = kindOf(object.name)
      const box = new Box3().setFromObject(object)
      let meshes = 0
      object.traverse((child) => {
        if (child.isMesh) meshes += 1
        child.userData.inspectItem = object
      })
      return { object, name: object.name, kind, category: categoryOf(kind), box, meshes }
    })
  }, [scene])
}

function Model({ scene, selected, onPick }) {
  const helper = useMemo(
    () => (selected ? new Box3Helper(selected.box, new Color('#ffcc33')) : null),
    [selected],
  )
  return (
    <>
      <primitive
        object={scene}
        onClick={(event) => {
          event.stopPropagation()
          const hit = event.intersections.find((i) => i.object.visible && i.object.userData.inspectItem?.visible)
          onPick(hit?.object.userData.inspectItem ?? null)
        }}
      />
      {helper ? <primitive object={helper} /> : null}
    </>
  )
}

function Viewer() {
  const { scene } = useGLTF(SRC)
  const items = useItems(scene)
  const [selectedName, setSelectedName] = useState(null)
  const [hidden, setHidden] = useState(() => new Set())
  const [filter, setFilter] = useState('')
  const selected = items.find((item) => item.name === selectedName) ?? null

  const categories = useMemo(() => {
    const counts = new Map()
    for (const item of items) counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
    return [...counts.entries()].sort()
  }, [items])

  const toggleCategory = (category) => {
    setHidden((prev) => {
      const next = new Set(prev)
      const names = items.filter((item) => item.category === category).map((item) => item.name)
      const allHidden = names.every((name) => next.has(name))
      for (const name of names) {
        if (allHidden) next.delete(name)
        else next.add(name)
      }
      return next
    })
  }
  const toggleItem = (name) => {
    setHidden((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }
  useLayoutEffect(() => {
    for (const item of items) item.object.visible = !hidden.has(item.name)
  }, [items, hidden])

  const sceneBox = useMemo(() => new Box3().setFromObject(scene), [scene])
  const center = sceneBox.getCenter(new Vector3())
  const span = sceneBox.getSize(new Vector3()).length()
  const needle = filter.trim().toLowerCase()
  const listed = items.filter((item) => !needle || `${item.name} ${item.category}`.toLowerCase().includes(needle))

  return (
    <div style={{ display: 'flex', height: '100%' }}>
      <aside style={{ width: 320, overflow: 'auto', padding: 10, borderRight: '1px solid #26304a' }}>
        <div style={{ fontWeight: 600 }}>{SRC}</div>
        <div style={{ color: '#8f9bb5' }}>
          {items.length} items · scene size {fmt(sceneBox.getSize(new Vector3()))} m
        </div>
        <h4 style={{ margin: '10px 0 4px' }}>Selected</h4>
        {selected ? (
          <div data-testid="selected">
            <div style={{ fontWeight: 600 }}>{selected.name}</div>
            <div>category: {selected.category} · meshes: {selected.meshes}</div>
            <div>min: {fmt(selected.box.min)}</div>
            <div>max: {fmt(selected.box.max)}</div>
            <div>size: {fmt(selected.box.getSize(new Vector3()))}</div>
            {/* GLTFLoader strips "/" from node names, so list materials instead. */}
            <div>part materials: {selected.object.children.map((c) => c.material?.name ?? c.type).join(', ')}</div>
            <button type="button" onClick={() => toggleItem(selected.name)}>
              {hidden.has(selected.name) ? 'Show' : 'Hide'} selected
            </button>{' '}
            <button type="button" onClick={() => setSelectedName(null)}>Clear</button>
          </div>
        ) : (
          <div style={{ color: '#8f9bb5' }}>Click an object or list entry.</div>
        )}
        <h4 style={{ margin: '10px 0 4px' }}>Categories (click to hide/show)</h4>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {categories.map(([category, count]) => {
            const off = items.filter((i) => i.category === category).every((i) => hidden.has(i.name))
            return (
              <button key={category} type="button" onClick={() => toggleCategory(category)} style={{ opacity: off ? 0.45 : 1 }}>
                {category} ({count})
              </button>
            )
          })}
        </div>
        <h4 style={{ margin: '10px 0 4px' }}>Items</h4>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="filter" style={{ width: '100%' }} />
        <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0' }}>
          {listed.map((item) => (
            <li key={item.name} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={!hidden.has(item.name)} onChange={() => toggleItem(item.name)} aria-label={`show ${item.name}`} />
              <button
                type="button"
                onClick={() => setSelectedName(item.name)}
                style={{ all: 'unset', cursor: 'pointer', color: item.name === selectedName ? '#ffcc33' : undefined }}
              >
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div style={{ flex: 1 }}>
        <Canvas camera={{ position: [center.x + span * 0.35, span * 0.6, center.z + span * 0.55], fov: 40, near: 0.05, far: span * 10 }}>
          <color attach="background" args={['#0b1020']} />
          <hemisphereLight args={['#ffffff', '#445066', 1.6]} />
          <directionalLight position={[6, 12, 8]} intensity={1.8} />
          <Model scene={scene} selected={selected} onPick={(object) => setSelectedName(object?.name ?? null)} />
          <OrbitControls target={center} makeDefault />
          <axesHelper args={[1]} />
        </Canvas>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<div style={{ padding: 16 }}>Loading {SRC}…</div>}>
      <Viewer />
    </Suspense>
  </StrictMode>,
)
