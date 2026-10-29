import { useEffect, useState } from 'react'

/**
 * @param {{
 *   items: Array<{ id: string, label: string, icon: import('lucide-react').LucideIcon }>,
 * }} props
 */
export function SettingsNav({ items }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? '')

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter(Boolean)

    if (sections.length === 0) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id)
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.25, 0.5] },
    )

    for (const section of sections) {
      observer.observe(section)
    }
    return () => observer.disconnect()
  }, [items])

  function scrollTo(id) {
    const el = document.getElementById(id)
    if (!el) return
    setActiveId(id)
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function buttonClass(active, compact) {
    const base =
      'cursor-pointer items-center rounded-2xl text-sm transition-[background-color,color,box-shadow,transform] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.98]'
    if (active) {
      return `${base} flex bg-accent font-medium text-accent-ink shadow-[0_8px_20px_color-mix(in_srgb,var(--ink)_10%,transparent)] ${compact ? 'shrink-0 gap-2 px-3.5 py-2 whitespace-nowrap' : 'w-full gap-3 px-2.5 py-2.5 text-left'}`
    }
    return `${base} flex text-muted hover:bg-hover hover:text-ink ${compact ? 'shrink-0 gap-2 border border-line bg-surface/80 px-3.5 py-2 whitespace-nowrap' : 'w-full gap-3 px-2.5 py-2.5 text-left'}`
  }

  function renderItem(item, compact) {
    const Icon = item.icon
    const active = activeId === item.id
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => scrollTo(item.id)}
        aria-current={active ? 'true' : undefined}
        className={buttonClass(active, compact)}
      >
        <span
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-xl ${
            active ? 'bg-accent-ink/10' : 'bg-canvas'
          }`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        {item.label}
      </button>
    )
  }

  return (
    <>
      <nav
        aria-label="Settings sections"
        className="flex gap-2 overflow-x-auto pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => renderItem(item, true))}
      </nav>

      <nav
        aria-label="Settings sections"
        className="acrylic-panel hidden space-y-1 rounded-xl border border-line p-2 shadow-[0_1px_2px_rgba(32,33,36,0.04),0_8px_24px_rgba(32,33,36,0.05)] lg:block"
      >
        {items.map((item) => renderItem(item, false))}
      </nav>
    </>
  )
}
