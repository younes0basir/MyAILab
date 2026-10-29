/**
 * @param {{
 *   id: string,
 *   icon: import('lucide-react').LucideIcon,
 *   title: string,
 *   description?: string,
 *   tone?: 'default' | 'danger',
 *   children: import('react').ReactNode,
 * }} props
 */
export function SettingsSection({ id, icon: Icon, title, description, tone = 'default', children }) {
  const isDanger = tone === 'danger'

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={`settings-card-interactive scroll-mt-28 overflow-hidden rounded-xl border bg-surface shadow-[0_1px_2px_rgba(32,33,36,0.04),0_8px_24px_rgba(32,33,36,0.05)] ${
        isDanger ? 'border-danger/25' : 'border-line'
      }`}
    >
      <div
        className={`flex gap-3.5 border-b px-5 py-5 sm:px-7 ${
          isDanger ? 'border-danger/15 bg-danger/[0.04]' : 'border-line'
        }`}
      >
        <div
          className={`settings-section-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${
            isDanger ? 'border-danger/25 bg-danger/8 text-danger' : 'border-transparent bg-accent-soft text-accent'
          }`}
        >
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
        <div className="min-w-0 pt-0.5">
          <h2
            id={`${id}-heading`}
            className={`text-base font-semibold tracking-[-0.02em] ${isDanger ? 'text-danger' : 'text-ink'}`}
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="px-5 py-5 sm:px-7 sm:py-6">{children}</div>
    </section>
  )
}
