import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiFetch('/api/auth/me')
      .then((data) => {
        if (!cancelled) setUser(data.user ?? null)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const applySettingsUser = useCallback((settings) => {
    setUser((prev) => {
      if (!prev || !settings) return prev
      return {
        ...prev,
        username: settings.username ?? null,
      }
    })
  }, [])

  const value = useMemo(() => ({
    user,
    ready,
    applySettingsUser,
    async refreshUser() {
      const data = await apiFetch('/api/auth/me')
      setUser(data.user ?? null)
      return data.user
    },
    async register(email, password, username) {
      const cleanUsername = typeof username === 'string' ? username.trim() : ''
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, username: cleanUsername }),
      })
      let registeredUser = data.user
      if (cleanUsername && !registeredUser?.username) {
        const patched = await apiFetch('/api/account/settings', {
          method: 'PATCH',
          body: JSON.stringify({ username: cleanUsername }),
        })
        registeredUser = {
          ...registeredUser,
          username: patched?.settings?.username ?? cleanUsername,
        }
      }
      setUser(registeredUser)
      return registeredUser
    },
    async login(email, password) {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      setUser(data.user)
      return data.user
    },
    async logout() {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' })
      } finally {
        setUser(null)
      }
    },
  }), [user, ready, applySettingsUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
