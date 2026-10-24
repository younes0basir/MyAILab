import { useEffect, useState } from 'react'
import { ArrowLeft, Loader2, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchTools } from '../lib/toolService.js'

/**
 * @typedef {object} ToolSummary
 * @property {string} id
 * @property {string} displayName
 * @property {string} description
 * @property {'CHAT' | 'IMAGE' | 'VIDEO' | 'CODE'} generationType
 * @property {string} providerCode
 * @property {'free' | 'partial'} costTier
 * @property {'active' | 'planned'} status
 * @property {string} [category]
 */

function costLabel(tier) {
  if (tier === 'free') return 'Free'
  return 'Partial / BYOK'
}

function statusBadge(status) {
  if (status === 'active') {
    return (
      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-ink">
        Ready
      </span>
    )
  }
  return (
    <span className="rounded-full bg-muted/15 px-2 py-0.5 text-[11px] font-medium text-muted">
      Coming soon
    </span>
  )
}

export function ToolsPage() {
  const [tools, setTools] = useState(/** @type {ToolSummary[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const data = await fetchTools()
        if (!cancelled) setTools(Array.isArray(data.tools) ? data.tools : [])
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load tools.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const grouped = tools.reduce((acc, tool) => {
    const key = tool.category ?? 'Other'
    if (!acc[key]) acc[key] = []
    acc[key].push(tool)
    return acc
  }, /** @type {Record<string, ToolSummary[]>} */ ({}))

  return (
    <div className="flex min-h-full flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-surface/80 px-4 py-4 backdrop-blur-sm md:px-8">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <Link
            to="/app"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            aria-label="Back to studio"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Wrench className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight">Tools</h1>
              <p className="text-sm text-muted">Single-purpose AI workflows — combine them later in chat.</p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-8">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Loading tools…
          </div>
        ) : null}

        {!loading && error ? (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-red-600">{error}</p>
        ) : null}

        {!loading && !error
          ? Object.entries(grouped).map(([category, items]) => (
              <section key={category} className="mb-10">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{category}</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {items.map((tool) => {
                    const disabled = tool.status !== 'active'
                    const inner = (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-medium leading-snug">{tool.displayName}</h3>
                          {statusBadge(tool.status)}
                        </div>
                        <p className="mt-2 line-clamp-3 text-sm text-muted">{tool.description}</p>
                        <p className="mt-3 text-[11px] text-muted">
                          {costLabel(tool.costTier)} · {tool.providerCode.replace(/_/g, ' ')}
                        </p>
                      </>
                    )

                    return (
                      <li key={tool.id}>
                        {disabled ? (
                          <div className="h-full rounded-2xl border border-line bg-surface/60 p-4 opacity-80">
                            {inner}
                          </div>
                        ) : (
                          <Link
                            to={`/app/tools/${encodeURIComponent(tool.id)}`}
                            className="block h-full rounded-2xl border border-line bg-surface p-4 transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))] hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                          >
                            {inner}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))
          : null}
      </main>
    </div>
  )
}
