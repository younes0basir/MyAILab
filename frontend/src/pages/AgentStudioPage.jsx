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
      className="inline-flex w-full min-w-0 items-center rounded-xl border border-line bg-canvas p-0.5 sm:w-auto"
    >
      <button
        type="button"
        role="tab"
        aria-selected={view === 'world'}
        onClick={() => setView('world')}
        className={`h-8 min-w-0 flex-1 cursor-pointer rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-9 sm:flex-none sm:px-3 sm:text-sm ${
          view === 'world' ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-muted hover:text-ink'
        }`}
      >
        <span className="sm:hidden">World</span>
        <span className="hidden sm:inline">Agent World</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === 'canvas'}
        onClick={() => setView('canvas')}
        className={`h-8 min-w-0 flex-1 cursor-pointer rounded-lg px-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:h-9 sm:flex-none sm:px-3 sm:text-sm ${
          view === 'canvas' ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]' : 'text-muted hover:text-ink'
        }`}
      >
        <span className="sm:hidden">Canvas</span>
        <span className="hidden sm:inline">Agent Canvas</span>
      </button>
    </div>
  )
}

function LiveStatusBadge() {
  const { execution, liveStatus, loadedAt } = useAgentStudio()
  const live = Boolean(liveStatus && execution?.liveStatus)
  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs ${
        live
          ? 'border-success/30 bg-success/10 text-success'
          : 'border-line bg-canvas text-muted'
      }`}
      title={live ? 'Live status available' : 'No live status — the backend does not expose it'}
    >
      <span
        className={`inline-block h-1.5 w-1.5 rounded-full ${live ? 'bg-success' : 'bg-muted'}`}
        aria-hidden="true"
      />
      <span className="truncate">{live ? 'Live' : 'No live status'}</span>
      {loadedAt ? <span className="hidden truncate xl:inline">{` · ${new Date(loadedAt).toLocaleTimeString()}`}</span> : null}
    </span>
  )
}

function StudioShell() {
  const { view, loading, error, reload } = useAgentStudio()

  return (
    <div className="flex h-dvh min-w-0 flex-col overflow-hidden bg-canvas text-ink">
      <header className="acrylic-panel flex shrink-0 flex-col gap-2 border-b border-line px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:px-4 lg:h-14 lg:flex-nowrap">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            to="/app"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="Back to chat"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <h1 className="min-w-0 truncate text-sm font-semibold tracking-tight">Agent Studio</h1>
          <div className="ml-1 hidden min-w-0 lg:block">
            <LiveStatusBadge />
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:ml-auto">
          <SegmentedControls />
          {error ? (
            <button
              type="button"
              onClick={reload}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-sm font-medium transition-colors hover:bg-hover"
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
