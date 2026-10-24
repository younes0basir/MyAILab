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

  function navButtonClass(active, compact) {
    const base =
      'cursor-pointer items-center gap-2 rounded-xl text-sm transition-[background-color,color,transform,box-shadow] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:scale-[0.98]'
    if (active) {
      return `${base} flex bg-accent font-medium text-accent-ink shadow-sm ${compact ? 'shrink-0 px-3 py-2' : 'w-full gap-2.5 px-3 py-2.5 text-left'}`
    }
    return `${base} flex text-muted hover:bg-hover hover:text-ink ${compact ? 'shrink-0 border border-line bg-surface px-3 py-2' : 'w-full gap-2.5 px-3 py-2.5 text-left'}`
  }

  return (
    <>
      <nav
        aria-label="Settings sections"
        className="flex gap-2 overflow-x-auto pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const Icon = item.icon
          const active = activeId === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollTo(item.id)}
              className={`${navButtonClass(active, true)} active:scale-[0.98]`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </nav>

      <nav aria-label="Settings sections" className="hidden space-y-1 lg:block">
        {items.map((item) => {
          const Icon = item.icon
          const active = activeId === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollTo(item.id)}
              className={navButtonClass(active, false)}
            >
              <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </nav>
    </>
  )
}
