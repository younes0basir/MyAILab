import { memo } from 'react'
import { Search } from 'lucide-react'
import { useAgentStudio } from '../../studio/AgentStudioContext.jsx'

const runtimeBadgeClass =
  'inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium'

function runtimeBadge(runtime) {
  if (runtime === 'configured') {
    return (
      <span className={`${runtimeBadgeClass} border-line bg-canvas text-muted`}>
        Configured
      </span>
    )
  }
  return (
    <span
      className={`${runtimeBadgeClass} border-[color-mix(in_srgb,var(--ink)_18%,var(--line))] bg-[color-mix(in_srgb,var(--ink)_6%,var(--surface))] text-ink`}
    >
      In runtime
    </span>
  )
}

export const AgentList = memo(function AgentList() {
  const { filteredAgents, query, setQuery, selectedAgentId, selectAgent, agents } = useAgentStudio()

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 p-2">
        <label className="relative block">
          <span className="sr-only">Search agents</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search agents"
            className="h-9 w-full rounded-[10px] border border-line bg-surface pl-8 pr-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_3px_rgba(17,17,17,0.1)]"
          />
        </label>
      </div>
      <nav aria-label="Agents" className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {filteredAgents.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted">
            {agents.length === 0 ? 'No agents loaded.' : 'No agents match your search.'}
          </p>
        ) : (
          <ul className="space-y-1">
            {filteredAgents.map((agent) => {
              const selected = agent.id === selectedAgentId
              return (
                <li key={agent.id}>
                  <button
                    type="button"
                    onClick={() => selectAgent(agent.id)}
                    aria-pressed={selected}
                    className={`flex w-full min-w-0 flex-col items-start gap-1 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                      selected
                        ? 'border-[color-mix(in_srgb,var(--ink)_30%,var(--line))] bg-[color-mix(in_srgb,var(--ink)_6%,var(--surface))]'
                        : 'border-transparent hover:bg-hover'
                    }`}
                  >
                    <div className="flex w-full min-w-0 items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{agent.name}</span>
                      {runtimeBadge(agent.runtime)}
                    </div>
                    <span className="w-full min-w-0 truncate text-xs text-muted">
                      {agent.provider ?? 'No provider'} · {agent.model ?? 'No model bound'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </nav>
    </div>
  )
})
