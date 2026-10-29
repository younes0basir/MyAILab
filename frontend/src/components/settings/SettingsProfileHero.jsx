import { Sparkles } from 'lucide-react'

/**
 * @param {{
 *   email?: string,
 *   username?: string,
 *   planName?: string | null,
 * }} props
 */
export function SettingsProfileHero({ email, username, planName }) {
  const handle = username?.trim()
  const displayName = handle || 'Utilisateur'
  const initials = handle ? handle.slice(0, 2).toUpperCase() : '?'

  return (
    <div className="settings-card-interactive relative overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(32,33,36,0.04),0_8px_24px_rgba(32,33,36,0.05)]">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,color-mix(in_srgb,var(--ink)_7%,transparent),transparent_52%)]"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-5 px-5 py-5 sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div
          className="settings-avatar-glow grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-accent text-lg font-semibold tracking-tight text-accent-ink"
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-muted uppercase">Account</p>
          <p className="mt-1 truncate text-2xl font-semibold tracking-[-0.03em] text-ink">{displayName}</p>
          <p className="mt-1 truncate text-sm text-muted">{email || 'No email on this account'}</p>
        </div>
        {planName ? (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink">
            <Sparkles className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            {planName}
          </span>
        ) : null}
      </div>
    </div>
  )
}
