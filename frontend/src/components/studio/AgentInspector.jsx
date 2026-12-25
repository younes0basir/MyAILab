import { memo } from 'react'
import { useAgentStudio } from '../../studio/AgentStudioContext.jsx'

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2 py-1.5 text-sm">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  )
}

function Empty({ children }) {
  return <span className="text-muted">{children}</span>
}

export const AgentInspector = memo(function AgentInspector() {
  const { selectedAgent, agents, execution, liveStatus } = useAgentStudio()

  if (!selectedAgent) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted">
        Select an agent to see its details.
      </div>
    )
  }

  const children = Array.isArray(selectedAgent.children)
    ? selectedAgent.children
        .map((id) => agents.find((a) => a.id === id))
        .filter(Boolean)
    : []

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="border-b border-line p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="min-w-0 text-base font-semibold tracking-tight break-words text-ink">{selectedAgent.name}</h2>
          <span
            className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              selectedAgent.runtime === 'configured'
                ? 'border-line bg-canvas text-muted'
                : 'border-[color-mix(in_srgb,var(--ink)_18%,var(--line))] bg-[color-mix(in_srgb,var(--ink)_6%,var(--surface))] text-ink'
            }`}
          >
            {selectedAgent.runtime === 'configured' ? 'Configured, not invoked' : 'Active in runtime'}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted">
          {selectedAgent.type} · {selectedAgent.provider ?? 'No provider'}
        </p>
      </div>

      <dl className="px-4 py-2">
        <Row label="Description">
          {selectedAgent.description ? (
            <span className="leading-relaxed">{selectedAgent.description}</span>
          ) : (
            <Empty>Not available</Empty>
          )}
        </Row>
        <Row label="Status">
          {liveStatus ? (
            <span className="capitalize">{selectedAgent.status ?? 'unknown'}</span>
          ) : (
            <Empty>
              Unknown — the backend does not expose live agent status
              {execution?.liveStatus === false ? '' : '.'}
            </Empty>
          )}
        </Row>
        <Row label="Current task">
          {selectedAgent.currentTask ? selectedAgent.currentTask : <Empty>None reported</Empty>}
        </Row>
        <Row label="Last activity">
          {selectedAgent.lastActivity ? (
            new Date(selectedAgent.lastActivity).toLocaleString()
          ) : (
            <Empty>Not available</Empty>
          )}
        </Row>
        <Row label="Provider">
          {selectedAgent.provider ?? <Empty>Not available</Empty>}
        </Row>
        <Row label="Model">
          {selectedAgent.model ? (
            <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-xs text-ink">
              {selectedAgent.model}
            </code>
          ) : (
            <Empty>
              {selectedAgent.id === 'image' || selectedAgent.id === 'video'
                ? 'See available models below'
                : 'No model bound'}
            </Empty>
          )}
        </Row>
        <Row label="Capabilities">
          {Array.isArray(selectedAgent.capabilities) && selectedAgent.capabilities.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {selectedAgent.capabilities.map((capability) => (
                <li
                  key={capability}
                  className="inline-flex max-w-full items-center whitespace-nowrap rounded-full border border-line bg-canvas px-2 py-0.5 text-xs text-ink"
                >
                  {capability}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>None declared</Empty>
          )}
        </Row>
        <Row label="Child agents">
          {children.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {children.map((child) => (
                <li
                  key={child.id}
                  className="inline-flex max-w-full items-center whitespace-nowrap rounded-full border border-line bg-surface px-2 py-0.5 text-xs text-ink"
                >
                  {child.name}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>None</Empty>
          )}
        </Row>
        {(selectedAgent.id === 'image' || selectedAgent.id === 'video') &&
        Array.isArray(selectedAgent.availableModels) ? (
          <Row label="Models">
            <ul className="space-y-1">
              {selectedAgent.availableModels.map((model) => (
                <li key={model.modelKey} className="flex flex-wrap items-center gap-1.5 text-xs">
                  <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-ink">
                    {model.displayName}
                  </code>
                  <span className="text-muted">
                    {model.providerCode} · {model.creditCost} credits
                    {model.modelKey === selectedAgent.defaultModelKey ? ' · default' : ''}
                  </span>
                </li>
              ))}
            </ul>
          </Row>
        ) : null}
      </dl>

      <div className="border-t border-line px-4 py-3">
        <h3 className="text-xs font-medium text-muted">Execution &amp; history</h3>
        <ul className="mt-2 space-y-1 text-xs text-muted">
          <li>
            Live status:{' '}
            {execution?.liveStatus ? 'available' : <span className="text-ink">not available</span>}
          </li>
          <li>
            Run history:{' '}
            {execution?.runHistory ? 'available' : <span className="text-ink">not available</span>}
          </li>
          <li>
            Event stream:{' '}
            {execution?.eventStream ? 'available' : <span className="text-ink">not available</span>}
          </li>
        </ul>
        {execution?.note ? (
          <p className="mt-2 leading-relaxed text-muted">{execution.note}</p>
        ) : null}
      </div>
    </div>
  )
})
