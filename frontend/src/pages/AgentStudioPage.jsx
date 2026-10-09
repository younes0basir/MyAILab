import { Suspense, lazy } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { AgentStudioProvider, useAgentStudio } from '../studio/AgentStudioContext.jsx'
import { AgentList } from '../components/studio/AgentList.jsx'
import { AgentInspector } from '../components/studio/AgentInspector.jsx'

// Lazy-load the heavy views so three/r3f/drei and xyflow only load when needed.
const AgentWorld = lazy(() =>
  import('../components/studio/AgentWorld.jsx').then((m) => ({ default: m.AgentWorld })),
)
const AgentCanvas = lazy(() =>
  import('../components/studio/AgentCanvas.jsx').then((m) => ({ default: m.AgentCanvas })),
)

function SegmentedControls() {
  const { view, setView } = useAgentStudio()
  return (
    <div
      role="tablist"
      aria-label="Agent Studio view"
      className="inline-flex items-center rounded-xl border border-line bg-canvas p-0.5"
    >
      <button
        type="button"
        role="tab"
        aria-selected={view === 'world'}
        onClick={() => setView('world')}
        className={`h-9 cursor-pointer rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
          view === 'world' ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-muted hover:text-ink'
        }`}
      >
        Agent World
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === 'canvas'}
        onClick={() => setView('canvas')}
        className={`h-9 cursor-pointer rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
          view === 'canvas' ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-muted hover:text-ink'
        }`}
      >
        Agent Canvas
      </button>
    </div>
  )
}

function LiveStatusBadge() {
  const { execution, liveStatus, loadedAt } = useAgentStudio()
  const live = Boolean(liveStatus && execution?.liveStatus)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
        live
          ? 'border-[color-mix(in_srgb,#3a8a3a_40%,var(--line))] bg-[color-mix(in_srgb,#3a8a3a_10%,var(--surface))] text-[#3a8a3a]'
          : 'border-line bg-canvas text-muted'
      }`}
      title={live ? 'Live status available' : 'No live status — the backend does not expose it'}
    >
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${live ? 'bg-[#3a8a3a]' : 'bg-muted'}`}
        aria-hidden="true"
      />
      {live ? 'Live' : 'No live status'}
      {loadedAt ? ` · updated ${new Date(loadedAt).toLocaleTimeString()}` : ''}
    </span>
  )
}

function StudioShell() {
  const { view, loading, error, reload } = useAgentStudio()

  return (
    <div className="flex h-dvh flex-col bg-canvas text-ink">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-canvas/95 px-3 backdrop-blur-sm sm:px-4">
        <Link
          to="/app"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          aria-label="Back to chat"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <h1 className="text-sm font-semibold tracking-tight">Agent Studio</h1>
        <div className="ml-2 hidden sm:block">
          <LiveStatusBadge />
        </div>
        <div className="ml-auto flex items-center gap-2">
          <SegmentedControls />
          {error ? (
            <button
              type="button"
              onClick={reload}
              className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-line bg-surface px-3 text-sm font-medium transition-colors hover:bg-hover"
            >
              Retry
            </button>
          ) : null}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
        {/* Left: agent list */}
        <aside className="flex h-48 shrink-0 flex-col border-b border-line bg-sidebar md:h-auto md:w-72 md:border-b-0 md:border-r">
          <AgentList />
        </aside>

        {/* Center: active view */}
        <main className="relative min-h-[320px] flex-1 overflow-hidden md:min-h-0">
          {view === 'world' ? (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-muted">
                  Loading agent world…
                </div>
              }
            >
              <AgentWorld />
            </Suspense>
          ) : (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-muted">
                  Loading agent graph…
                </div>
              }
            >
              <AgentCanvas />
            </Suspense>
          )}
        </main>

        {/* Right: shared inspector */}
        <aside className="flex h-56 shrink-0 flex-col border-t border-line bg-surface md:h-auto md:w-80 md:border-t-0 md:border-l">
          <AgentInspector />
        </aside>
      </div>

      <div className="shrink-0 border-t border-line bg-canvas px-3 py-1.5 text-center text-[11px] text-muted sm:hidden">
        {loading ? 'Loading…' : error ? `Error: ${error}` : 'Status: unknown — backend exposes no live status'}
      </div>
    </div>
  )
}

export function AgentStudioPage() {
  return (
    <AgentStudioProvider>
      <StudioShell />
    </AgentStudioProvider>
  )
}
