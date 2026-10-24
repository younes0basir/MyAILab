import { useEffect, useRef, useState } from 'react'

/**
 * @param {{
 *   children: import('react').ReactNode,
 *   className?: string,
 *   delay?: number,
 * }} props
 */
export function SettingsReveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -8% 0px' },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`${visible ? 'settings-reveal--visible' : 'settings-reveal'} ${className}`.trim()}
      style={{ '--settings-reveal-delay': `${delay}ms` }}
    >
      {children}
    </div>
  )
}
