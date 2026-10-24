import { Sparkles } from 'lucide-react'

/**
 * @param {{
 *   email?: string,
 *   firstName?: string,
 *   lastName?: string,
 *   username?: string,
 *   planName?: string | null,
 * }} props
 */
export function SettingsProfileHero({ email, firstName, lastName, username, planName }) {
  const displayName =
    [firstName, lastName].filter(Boolean).join(' ').trim() ||
    username?.trim() ||
    email?.split('@')[0] ||
    'Account'

  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?'

  return (
    <div className="settings-card-interactive panel-shadow relative overflow-hidden rounded-2xl border border-line bg-surface">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_color-mix(in_srgb,var(--ink)_6%,transparent),transparent_55%)]"
        aria-hidden="true"
      />
      <div
        className="settings-hero-shimmer pointer-events-none absolute inset-0 opacity-40"
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-center gap-4 px-5 py-5 sm:px-6 sm:py-6">
        <div
          className="settings-avatar-glow flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-canvas text-lg font-semibold tracking-tight text-ink"
          aria-hidden="true"
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold tracking-tight text-ink">{displayName}</p>
          <p className="mt-0.5 truncate text-sm text-muted">{email}</p>
          {username ? (
            <p className="mt-1 text-xs text-muted">@{username}</p>
          ) : null}
        </div>
        {planName ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/90 px-3 py-1 text-xs font-medium text-ink backdrop-blur-sm transition-transform duration-300 hover:scale-[1.02]">
            <Sparkles className="h-3.5 w-3.5 text-muted settings-limit-icon" aria-hidden="true" />
            {planName}
          </span>
        ) : null}
      </div>
    </div>
  )
}
