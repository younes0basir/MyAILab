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
      className={`settings-card-interactive scroll-mt-28 panel-shadow overflow-hidden rounded-2xl border bg-surface ${
        isDanger ? 'border-danger/20' : 'border-line'
      }`}
    >
      <div
        className={`flex gap-3 border-b px-5 py-4 sm:px-6 ${
          isDanger ? 'border-danger/15 bg-danger/[0.03]' : 'border-line bg-canvas/40'
        }`}
      >
        <div
          className={`settings-section-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 ${
            isDanger ? 'border-danger/20 bg-danger/5' : 'border-line bg-surface'
          }`}
        >
          <Icon
            className={`h-[18px] w-[18px] ${isDanger ? 'text-danger' : 'text-muted'}`}
            aria-hidden="true"
          />
        </div>
        <div className="min-w-0 pt-0.5">
          <h2
            id={`${id}-heading`}
            className={`text-[15px] font-semibold tracking-tight ${isDanger ? 'text-danger' : 'text-ink'}`}
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="px-5 py-5 sm:px-6 sm:py-6">{children}</div>
    </section>
  )
}
