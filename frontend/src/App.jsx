import { useCallback, useEffect, useState } from 'react'

import { API_BASE_URL } from './config/env.js'
import { apiFetch } from './lib/api.js'

/** @typedef {'idle' | 'loading' | 'ok' | 'error'} CheckStatus */

/**
 * @param {CheckStatus} status
 * @param {'ok' | 'error' | 'unknown'} value
 */
function StatusPill({ label, status, value }) {
  const tone =
    status === 'loading'
      ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
      : value === 'ok'
        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
        : value === 'error'
          ? 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200'
          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'

  const text =
    status === 'loading'
      ? 'Checking…'
      : value === 'ok'
        ? 'Connected'
        : value === 'error'
          ? 'Unavailable'
          : 'Unknown'

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </span>
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}
      >
        {text}
      </span>
    </div>
  )
}

function App() {
  const [tailwindOn, setTailwindOn] = useState(false)
  const [checkStatus, setCheckStatus] = useState(/** @type {CheckStatus} */ ('idle'))
  const [health, setHealth] = useState(/** @type {Record<string, unknown> | null} */ (null))
  const [error, setError] = useState(/** @type {string | null} */ (null))

  const refreshStatus = useCallback(async () => {
    setCheckStatus('loading')
    setError(null)
    try {
      const payload = await apiFetch('/api/health')
      setHealth(payload)
      setCheckStatus('ok')
    } catch (err) {
      setHealth(null)
      setCheckStatus('error')
      setError(err instanceof Error ? err.message : 'Request failed')
    }
  }, [])

  useEffect(() => {
    refreshStatus()
  }, [refreshStatus])

  const apiLabel =
    API_BASE_URL === '' ? 'same origin (Vite proxy → backend)' : API_BASE_URL

  const backendReachable = checkStatus === 'ok' || checkStatus === 'error'
  const backendValue =
    checkStatus === 'error'
      ? 'error'
      : checkStatus === 'ok'
        ? 'ok'
        : 'unknown'

  const dbRecord =
    health && typeof health.database === 'object' && health.database !== null
      ? /** @type {{ status?: string; latencyMs?: number; branch?: string; message?: string }} */ (
          health.database
        )
      : null

  const dbValue =
    checkStatus === 'error'
      ? 'error'
      : dbRecord?.status === 'ok'
        ? 'ok'
        : dbRecord?.status === 'error'
          ? 'error'
          : 'unknown'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-slate-100 p-8 dark:bg-slate-950">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Tailwind test
        </h1>
        <p className="mt-2 max-w-sm text-slate-600 dark:text-slate-400">
          Backend and Neon Postgres status load on mount.
        </p>
      </header>

      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            System status
          </h2>
          <button
            type="button"
            onClick={refreshStatus}
            disabled={checkStatus === 'loading'}
            className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400"
          >
            Refresh
          </button>
        </div>

        <p className="mt-2 font-mono text-xs text-slate-600 dark:text-slate-400">
          <span className="text-slate-400">VITE_API_URL → </span>
          {apiLabel}
        </p>

        <div className="mt-4 space-y-2">
          <StatusPill
            label="Backend API"
            status={checkStatus}
            value={backendReachable ? backendValue : 'unknown'}
          />
          <StatusPill
            label="Neon database"
            status={checkStatus}
            value={dbValue}
          />
        </div>

        {dbRecord?.status === 'ok' && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Query latency{' '}
            <span className="font-mono text-slate-700 dark:text-slate-200">
              {dbRecord.latencyMs}ms
            </span>
            {dbRecord.branch ? (
              <>
                {' '}
                · branch{' '}
                <span className="font-mono text-slate-700 dark:text-slate-200">
                  {dbRecord.branch}
                </span>
              </>
            ) : null}
          </p>
        )}

        {dbRecord?.status === 'error' && dbRecord.message && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">
            {dbRecord.message}
          </p>
        )}

        {error && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}

        {health && (
          <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
            {JSON.stringify(health, null, 2)}
          </pre>
        )}
      </section>

      <button
        type="button"
        onClick={() => setTailwindOn((on) => !on)}
        className="cursor-pointer rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-indigo-500 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        {tailwindOn ? 'Turn styles off' : 'Turn Tailwind styles on'}
      </button>

      <div
        className={
          tailwindOn
            ? 'w-full max-w-md scale-105 rounded-2xl border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 to-teal-100 p-8 shadow-xl shadow-emerald-500/20 transition-all duration-300 dark:from-emerald-950 dark:to-teal-950'
            : 'w-full max-w-md rounded-lg border border-dashed border-slate-300 bg-white p-8 text-slate-500 transition-all duration-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
        }
      >
        <p className="text-lg font-medium text-slate-800 dark:text-slate-200">
          {tailwindOn ? 'Tailwind is working' : 'Plain card (no Tailwind flair)'}
        </p>
        <p className="mt-2 text-sm">
          {tailwindOn
            ? 'Gradients, shadows, and scale came from utility classes.'
            : 'Click the button above to apply utilities.'}
        </p>
      </div>
    </div>
  )
}

export default App
