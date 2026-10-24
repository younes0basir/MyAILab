import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { MediaCard } from '../components/MediaCard.jsx'
import { fetchTool, readFileAsBase64, runTool } from '../lib/toolService.js'

/**
 * @typedef {import('./ToolsPage.jsx').ToolSummary & { inputs?: ToolInputField[] }} ToolDetail
 * @typedef {{ key: string, type: string, label: string, required?: boolean, placeholder?: string, hint?: string, options?: Array<{ value: string, label: string }> }} ToolInputField
 */

export function ToolDetailPage() {
  const { toolId = '' } = useParams()
  const [tool, setTool] = useState(/** @type {ToolDetail | null} */ (null))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [values, setValues] = useState(/** @type {Record<string, string>} */ ({}))
  const [imagePreview, setImagePreview] = useState('')
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState('')
  const [result, setResult] = useState(/** @type {Record<string, unknown> | null} */ (null))
  const abortRef = useRef(/** @type {AbortController | null} */ (null))

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError('')
      setResult(null)
      setValues({})
      setImagePreview('')
      try {
        const data = await fetchTool(toolId)
        if (cancelled) return
        const next = data.tool ?? null
        setTool(next)
        if (next?.inputs) {
          /** @type {Record<string, string>} */
          const initial = {}
          for (const field of next.inputs) {
            if (field.type === 'select' && field.options?.length) {
              initial[field.key] = field.options[0].value
            } else {
              initial[field.key] = ''
            }
          }
          setValues(initial)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load tool.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [toolId])

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    [],
  )

  const imageFieldKey = useMemo(() => {
    if (!tool?.inputs) return null
    const field = tool.inputs.find((item) => item.type === 'image')
    return field?.key ?? null
  }, [tool])

  const onImageChange = useCallback(
    async (event) => {
      const file = event.target.files?.[0]
      if (!file || !imageFieldKey) return
      try {
        const base64 = await readFileAsBase64(file)
        setValues((prev) => ({ ...prev, [imageFieldKey]: base64 }))
        setImagePreview(URL.createObjectURL(file))
      } catch {
        setRunError('Could not read that image.')
      }
    },
    [imageFieldKey],
  )

  const onSubmit = useCallback(
    async (event) => {
      event.preventDefault()
      if (!tool || tool.status !== 'active') return

      setRunError('')
      setResult(null)
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setRunning(true)

      try {
        /** @type {Record<string, unknown>} */
        const payload = { ...values }
        if (imageFieldKey && payload[imageFieldKey]) {
          payload.sourceImageBase64 = payload[imageFieldKey]
        }
        const steps = payload.steps
        if (typeof steps === 'string' && steps.trim()) {
          payload.steps = Number(steps)
        } else {
          delete payload.steps
        }
        const cfg = payload.cfgScale
        if (typeof cfg === 'string' && cfg.trim()) {
          payload.cfgScale = Number(cfg)
        } else {
          delete payload.cfgScale
        }
        if (typeof payload.referenceImagesBase64 === 'string' && payload.referenceImagesBase64.trim()) {
          try {
            const parsed = JSON.parse(payload.referenceImagesBase64)
            if (Array.isArray(parsed)) {
              payload.referenceImagesBase64 = parsed
            } else {
              delete payload.referenceImagesBase64
            }
          } catch {
            delete payload.referenceImagesBase64
          }
        }
        if (payload.aspectRatio === '') {
          delete payload.aspectRatio
        }

        const response = await runTool(tool.id, payload, { signal: controller.signal })
        setResult(response)
      } catch (err) {
        if (controller.signal.aborted) return
        setRunError(err instanceof Error ? err.message : 'Tool run failed.')
      } finally {
        setRunning(false)
      }
    },
    [tool, values, imageFieldKey],
  )

  const imageUrl =
    result && typeof result.image === 'object' && result.image && 'url' in result.image
      ? String(result.image.url)
      : result && typeof result.asset === 'object' && result.asset && 'url' in result.asset
        ? String(result.asset.url)
        : ''

  const videoUrl =
    result && typeof result.video === 'object' && result.video && 'url' in result.video
      ? String(result.video.url)
      : result && typeof result.asset === 'object' && result.asset && 'url' in result.asset && result.kind === 'video'
        ? String(result.asset.url)
        : ''

  const chatText =
    result && result.kind === 'chat' && typeof result.text === 'string' ? result.text : ''

  return (
    <div className="flex min-h-full flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-surface/80 px-4 py-4 backdrop-blur-sm md:px-8">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Link
            to="/app/tools"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            aria-label="Back to tools"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold">{tool?.displayName ?? 'Tool'}</h1>
            {tool?.description ? <p className="truncate text-sm text-muted">{tool.description}</p> : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 md:px-8">
        {loading ? (
          <div className="flex items-center gap-2 text-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Loading…
          </div>
        ) : null}

        {!loading && error ? (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-red-600">{error}</p>
        ) : null}

        {!loading && tool && tool.status === 'planned' ? (
          <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
            This tool is on the roadmap and not wired yet. Pick a tool marked Ready on the shelf.
          </p>
        ) : null}

        {!loading && tool && tool.status === 'active' ? (
          <form onSubmit={onSubmit} className="space-y-5">
            {tool.inputs?.map((field) => {
              if (field.type === 'image') {
                return (
                  <div key={field.key}>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor={`tool-${field.key}`}>
                      {field.label}
                      {field.required ? ' *' : ''}
                    </label>
                    <input
                      id={`tool-${field.key}`}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={onImageChange}
                      className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-3 file:py-2 file:text-sm file:font-medium file:text-accent-ink"
                    />
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt=""
                        className="mt-3 max-h-48 rounded-xl border border-line object-contain"
                      />
                    ) : null}
                  </div>
                )
              }

              if (field.type === 'select') {
                return (
                  <div key={field.key}>
                    <label className="mb-1.5 block text-sm font-medium" htmlFor={`tool-${field.key}`}>
                      {field.label}
                    </label>
                    <select
                      id={`tool-${field.key}`}
                      value={values[field.key] ?? ''}
                      onChange={(event) =>
                        setValues((prev) => ({ ...prev, [field.key]: event.target.value }))
                      }
                      className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      {(field.options ?? []).map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )
              }

              const multiline = field.type === 'textarea'
              const Input = multiline ? 'textarea' : 'input'
              return (
                <div key={field.key}>
                  <label className="mb-1.5 block text-sm font-medium" htmlFor={`tool-${field.key}`}>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </label>
                  <Input
                    id={`tool-${field.key}`}
                    required={Boolean(field.required)}
                    placeholder={field.placeholder}
                    rows={multiline ? 4 : undefined}
                    value={values[field.key] ?? ''}
                    onChange={(event) =>
                      setValues((prev) => ({ ...prev, [field.key]: event.target.value }))
                    }
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  />
                  {field.hint ? <p className="mt-1 text-xs text-muted">{field.hint}</p> : null}
                </div>
              )
            })}

            {runError ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{runError}</p>
            ) : null}

            <button
              type="submit"
              disabled={running}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Running…
                </>
              ) : (
                'Run tool'
              )}
            </button>
          </form>
        ) : null}

        {imageUrl ? (
          <div className="mt-10">
            <h2 className="mb-3 text-sm font-semibold">Result</h2>
            <MediaCard
              media={{
                kind: 'image',
                url: imageUrl,
                prompt: values.prompt ?? tool?.displayName ?? '',
                aspect: '1:1',
                seed: 0,
              }}
            />
          </div>
        ) : null}

        {videoUrl ? (
          <div className="mt-10">
            <h2 className="mb-3 text-sm font-semibold">Result</h2>
            <MediaCard
              media={{
                kind: 'video',
                url: videoUrl,
                prompt: values.prompt ?? tool?.displayName ?? '',
                aspect: values.aspectRatio ?? '16:9',
                duration: Number(values.seconds) || 8,
                seed: 0,
              }}
            />
          </div>
        ) : null}

        {chatText ? (
          <div className="mt-10">
            <h2 className="mb-3 text-sm font-semibold">Result</h2>
            <div className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
              {chatText}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  )
}
