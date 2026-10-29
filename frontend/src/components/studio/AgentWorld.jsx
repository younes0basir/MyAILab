import { Component, Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useAgentStudio } from '../../studio/AgentStudioContext.jsx'
import { buildLabLayout } from './labLayout.js'
import { buildOfficeLayout } from './officeLayout.js'
import { robotStateOf } from './robotStatus.js'

// Lazy-load the 3D scenes so three/r3f/drei only load when Agent World is open.
const LabScene = lazy(() =>
  import('./LabScene.jsx').then((mod) => ({ default: mod.LabScene })),
)
const OfficeScene = lazy(() =>
  import('./OfficeScene.jsx').then((mod) => ({ default: mod.OfficeScene })),
)

/** Keeps WebGL/scene failures inside Agent World instead of unmounting the Studio. */
class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('Agent World scene failed', error)
    this.props.onError()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Agent World: isometric 3D office (public/models/open-plan-office.glb).
 *
 * Employees are the runtime agents from the inventory. The scene is
 * mounted only when Agent World is selected. If the office model cannot load,
 * the procedural lab is shown instead; if WebGL itself fails, a readable
 * panel remains while the agent list + inspector keep working (the parent
 * layout always renders them).
 */
export function AgentWorld() {
  const { agents, services, execution, selectedAgentId, selectAgent, loading, error } = useAgentStudio()
  const [webglFailed, setWebglFailed] = useState(false)
  const [officeError, setOfficeError] = useState('')
  const [tabHidden, setTabHidden] = useState(false)
  const [resetToken, setResetToken] = useState(0)
  const officeMode = !officeError

  useEffect(() => {
    function onVisibility() {
      setTabHidden(document.hidden)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  const layout = useMemo(() => buildLabLayout(agents, services), [agents, services])
  const officeLayout = useMemo(() => buildOfficeLayout(agents), [agents])
  const legend = useMemo(() => {
    const states = new Map()
    for (const agent of agents) {
      const state = robotStateOf(agent)
      states.set(state.kind, state)
    }
    return [...states.values()]
  }, [agents])

  if (webglFailed) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-ink">3D view unavailable</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            The 3D scene could not start (WebGL may be unavailable). The agent list and inspector
            on the side still work, and you can switch to the Agent Canvas graph view.
          </p>
          <button
            type="button"
            onClick={() => {
              setOfficeError('')
              setWebglFailed(false)
            }}
            className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-lg border border-line bg-canvas px-3 text-xs font-medium transition-colors hover:bg-hover"
          >
            Try again
          </button>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        Loading agent world…
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-danger">Could not load agents</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">{error}</p>
        </div>
      </div>
    )
  }

  if (agents.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-ink">No agents</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            The backend returned an empty agent inventory.
          </p>
        </div>
      </div>
    )
  }

  const liveFeed = Boolean(execution?.liveStatus)

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#070b16]">
      <SceneErrorBoundary key={officeMode ? 'office' : 'lab'} onError={() => setWebglFailed(true)}>
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center text-sm text-white/70">
              Loading 3D scene…
            </div>
          }
        >
          {officeMode ? (
            <OfficeScene
              layout={officeLayout}
              services={services}
              selectedAgentId={selectedAgentId}
              onSelect={selectAgent}
              tabHidden={tabHidden}
              resetToken={resetToken}
              onError={(err) => setOfficeError(err instanceof Error ? err.message : 'Unknown error')}
            />
          ) : (
            <LabScene
              layout={layout}
              selectedAgentId={selectedAgentId}
              onSelect={selectAgent}
              tabHidden={tabHidden}
              resetToken={resetToken}
            />
          )}
        </Suspense>
      </SceneErrorBoundary>
      <div className="acrylic-panel pointer-events-none absolute top-2 right-2 left-2 max-w-none rounded-[10px] border border-line px-2.5 py-1 text-[11px] text-ink shadow-sm sm:right-auto sm:max-w-md">
        {officeMode ? 'Isometric office' : 'Isometric lab'} · click an agent to inspect
        <span className="hidden sm:inline"> · drag to orbit · right-drag to pan · scroll to zoom</span>
      </div>
      {officeMode ? null : (
        <div
          role="status"
          className="acrylic-panel absolute top-14 right-2 left-2 flex max-w-none items-start gap-2 rounded-[10px] border border-line px-2.5 py-1.5 text-[11px] text-ink shadow-sm sm:left-auto sm:max-w-xs"
        >
          <span title={officeError}>Office model unavailable — showing the procedural lab.</span>
          <button
            type="button"
            onClick={() => setOfficeError('')}
            className="shrink-0 cursor-pointer rounded border border-line px-1.5 text-ink hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            Retry
          </button>
        </div>
      )}
      <div className="acrylic-panel pointer-events-none absolute right-2 bottom-12 left-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] border border-line px-2.5 py-1.5 text-[11px] text-ink shadow-sm sm:right-auto sm:bottom-2 sm:max-w-[min(36rem,calc(100%-7.5rem))]">
        {legend.map((state) => (
          <span key={state.kind} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[9px] font-bold ${
                state.kind === 'dormant' ? 'border border-dashed border-[#6b7385] text-[#8a93a6]' : 'text-[#0a0f1a]'
              }`}
              style={state.kind === 'dormant' ? undefined : { background: state.lamp }}
            >
              {state.glyph}
            </span>
            {state.kind === 'dormant' ? 'Not invoked' : state.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`inline-block h-2 w-2 rounded-full ${liveFeed ? 'bg-success' : 'border border-line'}`}
          />
          {liveFeed ? 'Live status feed' : 'No live status feed'}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setResetToken((token) => token + 1)}
        className="acrylic-panel absolute right-2 bottom-2 inline-flex h-8 cursor-pointer items-center rounded-[10px] border border-line px-2.5 text-[11px] font-medium text-ink shadow-sm transition-colors duration-200 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Reset view
      </button>
    </div>
  )
}
