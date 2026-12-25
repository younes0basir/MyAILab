import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Clapperboard, Code2, Image, Loader2, MessageSquare, Search, Wrench } from 'lucide-react'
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

const TYPE_META = {
  IMAGE: { icon: Image, label: 'Image' },
  VIDEO: { icon: Clapperboard, label: 'Video' },
  CHAT: { icon: MessageSquare, label: 'Chat' },
  CODE: { icon: Code2, label: 'Code' },
}

function costLabel(tier) {
  if (tier === 'free') return 'Free'
  return 'Partial / BYOK'
}

function statusBadge(status) {
  if (status === 'active') {
    return (
      <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
        Ready
      </span>
    )
  }
  return (
    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-muted/15 px-2 py-0.5 text-[11px] font-medium text-muted">
      Coming soon
    </span>
  )
}

function TypeIcon({ type }) {
  const meta = TYPE_META[type] ?? { icon: Wrench, label: type || 'Tool' }
  const Icon = meta.icon
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent" title={meta.label}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </span>
  )
}

export function ToolsPage() {
  const [tools, setTools] = useState(/** @type {ToolSummary[]} */ ([]))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [status, setStatus] = useState(/** @type {'all' | 'active' | 'planned'} */ ('all'))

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

  const categories = useMemo(() => {
    const names = [...new Set(tools.map((tool) => tool.category ?? 'Other'))]
    return ['All', ...names]
  }, [tools])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return tools.filter((tool) => {
      if (category !== 'All' && (tool.category ?? 'Other') !== category) return false
      if (status !== 'all' && tool.status !== status) return false
      if (!needle) return true
      const haystack = `${tool.displayName} ${tool.description} ${tool.providerCode}`.toLowerCase()
      return haystack.includes(needle)
    })
  }, [tools, query, category, status])

  const grouped = filtered.reduce((acc, tool) => {
    const key = tool.category ?? 'Other'
    if (!acc[key]) acc[key] = []
    acc[key].push(tool)
    return acc
  }, /** @type {Record<string, ToolSummary[]>} */ ({}))

  const readyCount = tools.filter((tool) => tool.status === 'active').length
  const filtersActive = query.trim().length > 0 || category !== 'All' || status !== 'all'

  function clearFilters() {
    setQuery('')
    setCategory('All')
    setStatus('all')
  }

  return (
    <div className="flex min-h-dvh min-w-0 flex-col overflow-x-clip bg-canvas text-ink">
      <header className="acrylic-panel sticky top-0 z-20 border-b border-line">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/app"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-muted transition-colors duration-200 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label="Back to studio"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold tracking-tight">Tools</h1>
            <p className="truncate text-sm text-muted sm:whitespace-normal">
              Single-purpose AI workflows — combine them later in chat.
            </p>
          </div>
          {!loading && !error ? (
            <p className="hidden shrink-0 text-sm text-muted sm:block">
              <span className="font-medium text-ink">{readyCount}</span> ready
            </p>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-8">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Loading tools…
          </div>
        ) : null}

        {!loading && error ? (
          <p className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        {!loading && !error ? (
          <>
            <div className="mb-5 flex flex-col gap-3">
              <label className="relative block min-w-0">
                <span className="sr-only">Search tools</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search tools"
                  autoComplete="off"
                  className="h-10 w-full rounded-[10px] border border-line bg-surface pr-3 pl-9 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_3px_rgba(17,17,17,0.1)]"
                />
              </label>

              <div className="flex min-w-0 flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Filter by category">
                  {categories.map((name) => {
                    const active = category === name
                    return (
                      <button
                        key={name}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setCategory(name)}
                        className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                          active ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-muted hover:text-ink'
                        }`}
                      >
                        {name}
                      </button>
                    )
                  })}
                </div>
                <div className="flex shrink-0 gap-2" role="group" aria-label="Filter by status">
                  {[
                    ['all', 'All'],
                    ['active', 'Ready'],
                    ['planned', 'Soon'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={status === id}
                      onClick={() => setStatus(/** @type {'all' | 'active' | 'planned'} */ (id))}
                      className={`h-8 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 text-xs font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        status === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-hover hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line bg-surface px-4 py-14 text-center">
                <p className="text-sm font-medium text-ink">No tools match these filters.</p>
                <p className="mt-1 text-sm text-muted">Try another category or clear the search.</p>
                {filtersActive ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-[10px] border border-line bg-canvas px-3 text-sm font-medium text-ink transition-colors duration-200 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Clear filters
                  </button>
                ) : null}
              </div>
            ) : (
              Object.entries(grouped).map(([group, items]) => (
                <section key={group} className="mb-8 sm:mb-10">
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">{group}</h2>
                    <p className="text-xs text-muted">{items.length}</p>
                  </div>
                  <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {items.map((tool) => {
                      const disabled = tool.status !== 'active'
                      const inner = (
                        <>
                          <div className="flex items-start gap-3">
                            <TypeIcon type={tool.generationType} />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                                <h3 className="min-w-0 text-[15px] leading-snug font-semibold">{tool.displayName}</h3>
                                {statusBadge(tool.status)}
                              </div>
                              <p className="mt-0.5 text-[11px] text-muted">{TYPE_META[tool.generationType]?.label ?? tool.generationType}</p>
                            </div>
                          </div>
                          <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">{tool.description}</p>
                          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                            <span>{costLabel(tool.costTier)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="min-w-0 break-words">{tool.providerCode.replace(/_/g, ' ')}</span>
                          </p>
                        </>
                      )

                      return (
                        <li key={tool.id} className="min-w-0">
                          {disabled ? (
                            <div className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 opacity-80 shadow-[0_1px_2px_rgba(32,33,36,0.04)]">
                              {inner}
                            </div>
                          ) : (
                            <Link
                              to={`/app/tools/${encodeURIComponent(tool.id)}`}
                              className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(32,33,36,0.04)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))] hover:shadow-[0_8px_24px_rgba(32,33,36,0.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            )}
          </>
        ) : null}
      </main>
    </div>
  )
}
