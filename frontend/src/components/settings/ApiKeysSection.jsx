import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react'
import { ApiError } from '../../lib/api.js'
import {
  deleteAccountCredential,
  fetchByokCatalog,
  fetchAccountCredentials,
  saveAccountCredential,
  updateAccountSettings,
} from '../../lib/accountService.js'
import { ProviderKeyCard } from './ProviderKeyCard.jsx'
import { categoryMeta, isPreferOwnKey, providerSlotKey } from './providerUi.js'

/**
 * @param {string} providerCode
 * @param {string} lane
 */
function slotKey(providerCode, lane) {
  return providerSlotKey(providerCode, lane)
}

/**
 * @param {{
 *   preferOwnKeys: Record<string, boolean>,
 *   onPreferOwnKeysChange: (next: Record<string, boolean>) => void,
 *   onNotice: (message: string) => void,
 * }} props
 */
export function ApiKeysSection({ preferOwnKeys, onPreferOwnKeysChange, onNotice }) {
  const [catalog, setCatalog] = useState([])
  const [saved, setSaved] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [draftKeys, setDraftKeys] = useState({})
  const [showKey, setShowKey] = useState({})
  const [pendingSlot, setPendingSlot] = useState('')
  const [slotErrors, setSlotErrors] = useState({})
  const [expandedSlots, setExpandedSlots] = useState({})
  const [removeConfirm, setRemoveConfirm] = useState('')
  const [activeFilter, setActiveFilter] = useState('all')

  const savedBySlot = useMemo(() => {
    const map = new Map()
    for (const row of saved) {
      map.set(slotKey(row.providerCode, row.credentialLane), row)
    }
    return map
  }, [saved])

  const connectedCount = useMemo(() => {
    return catalog.filter((slot) =>
      savedBySlot.has(slotKey(slot.providerCode, slot.credentialLane)),
    ).length
  }, [catalog, savedBySlot])

  const groupedCatalog = useMemo(() => {
    const groups = /** @type {Record<string, typeof catalog>} */ ({})
    for (const slot of catalog) {
      const cat = slot.category ?? 'chat'
      if (!groups[cat]) groups[cat] = []
      groups[cat].push(slot)
    }
    return Object.entries(groups).sort(
      (a, b) => categoryMeta(a[0]).order - categoryMeta(b[0]).order,
    )
  }, [catalog])

  const filteredGroups = useMemo(() => {
    if (activeFilter === 'all') return groupedCatalog
    return groupedCatalog.filter(([cat]) => cat === activeFilter)
  }, [groupedCatalog, activeFilter])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [catalogData, credData] = await Promise.all([
        fetchByokCatalog(),
        fetchAccountCredentials(),
      ])
      const slots = catalogData.slots ?? []
      setCatalog(slots)
      setSaved(credData.credentials ?? [])

      const initialExpanded = {}
      for (const slot of slots) {
        const key = slotKey(slot.providerCode, slot.credentialLane)
        initialExpanded[key] = !credData.credentials?.some(
          (row) =>
            slotKey(row.providerCode, row.credentialLane) === key,
        )
      }
      setExpandedSlots(initialExpanded)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load API key settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function setSlotError(key, message) {
    setSlotErrors((prev) => ({ ...prev, [key]: message }))
  }

  function clearSlotError(key) {
    setSlotErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  async function saveSlot(slot) {
    const key = slotKey(slot.providerCode, slot.credentialLane)
    const preferId = (slot.preferKey ?? key).toUpperCase()
    const apiKey = (draftKeys[key] ?? '').trim()
    if (!apiKey) {
      setSlotError(key, 'Enter an API key before connecting.')
      return
    }

    setPendingSlot(key)
    clearSlotError(key)
    try {
      const data = await saveAccountCredential({
        providerCode: slot.providerCode,
        credentialLane: slot.credentialLane,
        apiKey,
      })
      setSaved((prev) => {
        const filtered = prev.filter(
          (row) =>
            !(
              row.providerCode === slot.providerCode &&
              row.credentialLane === slot.credentialLane
            ),
        )
        return [...filtered, data.credential]
      })
      setDraftKeys((prev) => ({ ...prev, [key]: '' }))
      const nextPrefer = { ...preferOwnKeys, [preferId]: true }
      onPreferOwnKeysChange(nextPrefer)
      await updateAccountSettings({ preferences: { preferOwnKeys: nextPrefer } })
      onNotice(`${slot.label} connected.`)
      setExpandedSlots((prev) => ({ ...prev, [key]: false }))
    } catch (err) {
      setSlotError(key, err instanceof ApiError ? err.message : 'Could not save API key.')
    } finally {
      setPendingSlot('')
    }
  }

  async function removeSlot(slot) {
    const key = slotKey(slot.providerCode, slot.credentialLane)
    setPendingSlot(key)
    clearSlotError(key)
    setRemoveConfirm('')
    try {
      await deleteAccountCredential(slot.providerCode, slot.credentialLane)
      setSaved((prev) =>
        prev.filter(
          (row) =>
            !(
              row.providerCode === slot.providerCode &&
              row.credentialLane === slot.credentialLane
            ),
        ),
      )
      onNotice('Provider disconnected.')
      setExpandedSlots((prev) => ({ ...prev, [key]: true }))
    } catch (err) {
      setSlotError(key, err instanceof ApiError ? err.message : 'Could not remove API key.')
    } finally {
      setPendingSlot('')
    }
  }

  async function togglePrefer(slot, enabled) {
    const key = slotKey(slot.providerCode, slot.credentialLane)
    const preferId = (slot.preferKey ?? key).toUpperCase()
    const nextPrefer = { ...preferOwnKeys, [preferId]: enabled }
    onPreferOwnKeysChange(nextPrefer)
    clearSlotError(key)
    try {
      await updateAccountSettings({ preferences: { preferOwnKeys: nextPrefer } })
      onNotice(
        enabled
          ? `Your key is active for ${slot.capabilityLabel ?? slot.label}.`
          : 'Platform keys will be used for this provider.',
      )
    } catch (err) {
      onPreferOwnKeysChange(preferOwnKeys)
      setSlotError(key, err instanceof ApiError ? err.message : 'Could not update preference.')
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-muted">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
        Loading providers…
      </div>
    )
  }

  const filterOptions = [
    { id: 'all', label: 'All' },
    ...groupedCatalog.map(([cat]) => ({
      id: cat,
      label: categoryMeta(cat).label,
    })),
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
        <div className="flex gap-3 rounded-2xl border border-line bg-canvas/50 px-4 py-3.5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-ink" aria-hidden="true" />
          <div className="text-sm leading-relaxed text-muted">
            <p className="font-medium text-ink">Bring your own provider keys</p>
            <p className="mt-1">
              You control billing and quotas. MyAILab still routes each request to the right model—you never pick model IDs here.
            </p>
          </div>
        </div>

        <div className="settings-card-interactive rounded-2xl border border-line bg-surface px-4 py-3 text-center sm:min-w-[9rem]">
          <p className="text-2xl font-semibold tabular-nums tracking-tight transition-transform duration-300">
            {connectedCount}
            <span className="text-base font-normal text-muted">/{catalog.length}</span>
          </p>
          <p className="mt-0.5 text-xs text-muted">Connected</p>
        </div>
      </div>

      {connectedCount === catalog.length && catalog.length > 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-line bg-canvas/40 px-3 py-2 text-sm text-ink">
          <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
          All providers connected. Toggle each card to choose your key vs platform fallback.
        </p>
      ) : null}

      <div
        className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Filter providers"
      >
        {filterOptions.map((option) => {
          const active = activeFilter === option.id
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveFilter(option.id)}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-[background-color,color,transform,box-shadow] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.97] ${
                active
                  ? 'scale-[1.03] bg-accent text-accent-ink shadow-sm'
                  : 'border border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      {error ? (
        <p className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="space-y-8">
        {filteredGroups.map(([category, slots]) => {
          const { label: sectionLabel } = categoryMeta(category)
          return (
            <div key={category}>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                {sectionLabel} providers
              </h3>
              <ul className="space-y-3">
                {slots.map((slot) => {
                  const key = slotKey(slot.providerCode, slot.credentialLane)
                  const configured = savedBySlot.get(key)
                  const preferId = (slot.preferKey ?? key).toUpperCase()
                  const preferOwn = isPreferOwnKey(preferOwnKeys, preferId)
                  const busy = pendingSlot === key

                  return (
                    <li key={key}>
                      <ProviderKeyCard
                        slot={slot}
                        configured={Boolean(configured)}
                        keyHint={configured?.keyHint}
                        preferOwn={preferOwn}
                        expanded={Boolean(expandedSlots[key])}
                        onToggleExpand={() =>
                          setExpandedSlots((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                        draft={draftKeys[key] ?? ''}
                        onDraftChange={(value) => {
                          setDraftKeys((prev) => ({ ...prev, [key]: value }))
                          clearSlotError(key)
                        }}
                        showKey={Boolean(showKey[key])}
                        onToggleShowKey={() =>
                          setShowKey((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                        busy={busy}
                        error={slotErrors[key] ?? ''}
                        confirmRemove={removeConfirm === key}
                        onSave={() => saveSlot(slot)}
                        onRemoveRequest={() => setRemoveConfirm(key)}
                        onRemoveConfirm={() => removeSlot(slot)}
                        onRemoveCancel={() => setRemoveConfirm('')}
                        onPreferChange={(next) => togglePrefer(slot, next)}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>

      <p className="rounded-xl border border-dashed border-line bg-canvas/30 px-4 py-3 text-xs leading-relaxed text-muted">
        Keys are encrypted at rest and never shown again after save. Operators must set{' '}
        <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px]">CREDENTIALS_ENCRYPTION_KEY</code>{' '}
        on the server to enable storage.
      </p>
    </div>
  )
}
