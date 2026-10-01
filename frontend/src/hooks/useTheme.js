import { useCallback, useState } from 'react'

const THEME_KEY = 'myailab.theme'

function currentTheme() {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function useTheme() {
  const [theme, setTheme] = useState(currentTheme)

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next = current === 'dark' ? 'light' : 'dark'
      document.documentElement.classList.toggle('dark', next === 'dark')
      localStorage.setItem(THEME_KEY, next)
      return next
    })
  }, [])

  return { theme, isDark: theme === 'dark', toggleTheme }
}
