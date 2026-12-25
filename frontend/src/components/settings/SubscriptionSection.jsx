import { Image, Loader2, MessageSquare, Sparkles, Video } from 'lucide-react'

function formatWhen(value) {
  if (!value) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value))
  } catch {
    return String(value)
  }
}

function formatLimit(value) {
  if (value === null || value === undefined) return 'Unlimited'
  return value.toLocaleString()
}

function creditPercent(balance, allocation) {
  if (!allocation || allocation <= 0) return 0
  return Math.min(100, Math.round((balance / allocation) * 100))
}

/**
 * @param {{ billing: import('../../lib/accountService.js').BillingSummary | null, loading: boolean, error: string }} props
 */
export function SubscriptionSection({ billing, loading, error }) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Loading subscription…
      </div>
    )
  }

  if (error) {
    return (
      <p className="rounded-xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger" role="alert">
        {error}
      </p>
    )
  }

  if (!billing) return null

  const { plan, subscription, credits, displayPrice } = billing
  const percent = creditPercent(credits.balance, credits.monthlyAllocation)

  const limits = [
    { label: 'Chat', value: formatLimit(plan.limits.maxChatRequests), icon: MessageSquare },
    { label: 'Images', value: formatLimit(plan.limits.maxImageGenerations), icon: Image },
    { label: 'Video', value: formatLimit(plan.limits.maxVideoGenerations), icon: Video },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xl font-semibold tracking-tight">{plan.name}</p>
            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[11px] font-medium capitalize text-muted">
              {subscription.status?.toLowerCase() ?? 'active'}
            </span>
          </div>
          <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted">{plan.description}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tracking-tight">{displayPrice}</p>
          <p className="text-xs text-muted capitalize">{plan.billingInterval?.toLowerCase() ?? 'monthly'}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-canvas/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">Credits remaining</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tabular-nums tracking-tight">
                {credits.balance.toLocaleString()}
              </span>
              <span className="text-sm text-muted">
                / {credits.monthlyAllocation.toLocaleString()} this period
              </span>
            </p>
          </div>
          <p className="text-xs text-muted">
            Resets {formatWhen(credits.nextResetAt)}
          </p>
        </div>
        <div className="settings-progress-track mt-4 h-2.5 overflow-hidden rounded-full bg-line">
          <div
            className="settings-progress-fill relative h-full overflow-hidden rounded-full bg-accent"
            style={{ width: `${percent}%` }}
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Credits remaining this period"
          />
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted">Lifetime earned</dt>
            <dd className="text-sm font-medium tabular-nums">{credits.lifetimeEarned.toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Lifetime used</dt>
            <dd className="text-sm font-medium tabular-nums">{credits.lifetimeUsed.toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Member since</dt>
            <dd className="text-sm font-medium">{formatWhen(subscription.startedAt)}</dd>
          </div>
        </dl>
      </div>

      <div>
        <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Monthly included usage
        </p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3">
          {limits.map((item) => {
            const Icon = item.icon
            return (
              <li
                key={item.label}
                className="settings-limit-tile flex items-center gap-3 rounded-2xl border border-line bg-canvas/50 px-3.5 py-3.5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-canvas">
                  <Icon className="settings-limit-icon h-4 w-4 text-muted" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs text-muted">{item.label}</p>
                  <p className="text-sm font-semibold tabular-nums">{item.value}</p>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Code generations: {formatLimit(plan.limits.maxCodeRequests)} / month
          {plan.prioritySupport ? ' · Priority support included' : ''}
        </p>
      </div>

      {subscription.hasBillingPortal ? (
        <button
          type="button"
          disabled
          className="inline-flex h-10 cursor-not-allowed items-center rounded-xl border border-line px-4 text-sm font-medium opacity-50"
        >
          Manage billing (coming soon)
        </button>
      ) : (
        <p className="text-xs text-muted">
          Paid upgrades and Stripe billing portal will appear here when enabled.
        </p>
      )}
    </div>
  )
}
