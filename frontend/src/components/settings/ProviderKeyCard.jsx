import { useState } from 'react'
import {
  ChevronDown,
  Cloud,
  Eye,
  EyeOff,
  ExternalLink,
  KeyRound,
  Trash2,
  UserRound,
} from 'lucide-react'
import { SettingsSwitch } from './SettingsSwitch.jsx'
import { categoryMeta, providerAccentClass } from './providerUi.js'
import {
  settingsFieldClass,
  settingsGhostBtnClass,
  settingsLabelClass,
  settingsPrimaryBtnClass,
  settingsSecondaryBtnClass,
} from './settingsStyles.js'

/**
 * @param {{
 *   slot: Record<string, unknown>,
 *   configured: boolean,
 *   keyHint?: string,
 *   preferOwn: boolean,
 *   expanded: boolean,
 *   onToggleExpand: () => void,
 *   draft: string,
 *   onDraftChange: (value: string) => void,
 *   showKey: boolean,
 *   onToggleShowKey: () => void,
 *   busy: boolean,
 *   error: string,
 *   confirmRemove: boolean,
 *   onSave: () => void,
 *   onRemoveRequest: () => void,
 *   onRemoveConfirm: () => void,
 *   onRemoveCancel: () => void,
 *   onPreferChange: (next: boolean) => void,
 * }} props
 */
export function ProviderKeyCard({
  slot,
  configured,
  keyHint,
  preferOwn,
  expanded,
  onToggleExpand,
  draft,
  onDraftChange,
  showKey,
  onToggleShowKey,
  busy,
  error,
  confirmRemove,
  onSave,
  onRemoveRequest,
  onRemoveConfirm,
  onRemoveCancel,
  onPreferChange,
}) {
  const category = /** @type {'image' | 'chat' | 'video'} */ (slot.category ?? 'chat')
  const { icon: CategoryIcon, label: categoryLabel } = categoryMeta(category)
  const accent = providerAccentClass(category)

  const usingLabel = !configured
    ? 'Add a key to connect'
    : preferOwn
      ? 'Using your API key'
      : 'Using MyAILab platform key'

  const statusDot =
    !configured ? 'bg-muted' : preferOwn ? 'bg-[#2d8a4e]' : 'bg-amber-500/80'

  const inputId = `api-key-${slot.providerCode}-${slot.credentialLane}`

  return (
    <article
      className={`settings-card-interactive overflow-hidden rounded-2xl border bg-surface bg-gradient-to-br ${accent}`}
    >
      <button
        type="button"
        onClick={onToggleExpand}
        className="flex w-full cursor-pointer items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-hover/40 sm:px-5"
        aria-expanded={expanded}
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-canvas/80">
          <CategoryIcon className="h-5 w-5 text-muted" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-canvas/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
              {categoryLabel}
            </span>
            <h3 className="text-sm font-semibold tracking-tight text-ink">{slot.label}</h3>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-muted sm:line-clamp-none">{slot.description}</p>
          <p className="mt-2 flex items-center gap-2 text-xs text-muted">
            <span
              className={`inline-block h-2 w-2 rounded-full ${statusDot} ${
                configured ? 'settings-status-live' : ''
              }`}
              aria-hidden="true"
            />
            {usingLabel}
            {configured && keyHint ? (
              <span className="font-mono text-[11px] text-ink/70">····{keyHint}</span>
            ) : null}
          </p>
        </div>
        <ChevronDown
          className={`mt-1 h-5 w-5 shrink-0 text-muted transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {expanded ? (
        <div className="settings-expand-in border-t border-line/80 bg-canvas/20 px-4 py-4 sm:px-5 sm:py-5">
          <div className="mb-4 flex flex-wrap gap-1.5">
            {(slot.models ?? []).map((model) => (
              <span
                key={String(model)}
                className="settings-chip-lift rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-medium text-muted"
              >
                {String(model)}
              </span>
            ))}
          </div>

          <div className="mb-4 grid gap-2 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs text-muted">
              <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              You supply the key
            </div>
            <div className="flex items-center justify-center rounded-xl border border-dashed border-line px-3 py-2.5 text-xs text-muted">
              MyAILab picks the model
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs text-muted">
              <SparklesIcon category={category} />
              {slot.capabilityLabel ?? 'Generation'}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-3">
            <div className="flex items-center gap-2 text-sm">
              {preferOwn ? (
                <KeyRound className="h-4 w-4 text-ink" aria-hidden="true" />
              ) : (
                <Cloud className="h-4 w-4 text-muted" aria-hidden="true" />
              )}
              <label htmlFor={`prefer-${inputId}`} className="text-ink">
                Prefer my key when saved
              </label>
            </div>
            <SettingsSwitch
              id={`prefer-${inputId}`}
              checked={preferOwn}
              disabled={!configured}
              onChange={onPreferChange}
              label="Prefer my key when saved"
            />
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={inputId} className={settingsLabelClass}>
                API key
              </label>
              <span className="font-mono text-[10px] text-muted">{slot.envHint}</span>
            </div>
            <div className="relative mt-1.5">
              <input
                id={inputId}
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  configured
                    ? 'Paste a new key to rotate'
                    : `Paste your ${slot.envHint ?? 'API key'}`
                }
                value={draft}
                onChange={(event) => onDraftChange(event.target.value)}
                className={`${settingsFieldClass} pr-11 font-mono text-xs`}
              />
              <button
                type="button"
                onClick={onToggleShowKey}
                className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error ? (
            <p className="mt-3 text-sm text-danger" role="alert">{error}</p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" disabled={busy} onClick={onSave} className={settingsPrimaryBtnClass}>
              {busy ? 'Saving…' : configured ? 'Update key' : 'Connect provider'}
            </button>
            {configured && !confirmRemove ? (
              <button
                type="button"
                disabled={busy}
                onClick={onRemoveRequest}
                className={`${settingsSecondaryBtnClass} gap-1.5 text-danger`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            ) : null}
            {confirmRemove ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/20 bg-danger/5 px-3 py-2">
                <span className="text-xs text-danger">Remove saved key?</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onRemoveConfirm}
                  className="inline-flex h-8 cursor-pointer items-center rounded-lg bg-[#8c2f2c] px-3 text-xs font-medium text-white"
                >
                  Yes, remove
                </button>
                <button type="button" disabled={busy} onClick={onRemoveCancel} className={settingsGhostBtnClass}>
                  Cancel
                </button>
              </div>
            ) : null}
            {slot.docsUrl ? (
              <a
                href={slot.docsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${settingsGhostBtnClass} gap-1.5`}
              >
                Get API key
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  )
}

/** @param {{ category: 'image' | 'chat' | 'video' }} props */
function SparklesIcon({ category }) {
  const { icon: Icon } = categoryMeta(category)
  return <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
}
