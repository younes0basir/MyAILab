export function ConversationGroup({ label, children }) {
  return (
    <section>
      <h2 className="px-3 pt-4 pb-1 text-[11px] font-medium tracking-[0.14em] text-[var(--sidebar-muted)] uppercase">{label}</h2>
      <ul className="space-y-0.5 px-2">{children}</ul>
    </section>
  )
}
