import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { SiteFrame } from '../components/SiteFrame.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { ApiError } from '../lib/api.js'

export function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, ready, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const next = typeof location.state?.from === 'string' ? location.state.from : '/app'

  useEffect(() => {
    setError('')
  }, [mode])

  if (!ready) {
    return (
      <SiteFrame>
        <div className="flex-1" />
      </SiteFrame>
    )
  }
  if (user) return <Navigate to={next} replace />

  async function onSubmit(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      if (isRegister) await register(email, password)
      else await login(email, password)
      navigate(next, { replace: true })
    } catch (err) {
      const unavailable = err instanceof ApiError && err.status >= 500
      setError(unavailable
        ? 'Le serveur ne répond pas. Réessaie.'
        : err instanceof ApiError
          ? err.message
          : 'Connexion impossible pour le moment.')
    } finally {
      setPending(false)
    }
  }

  return (
    <SiteFrame>
      <main className="flex flex-1 items-center justify-center px-6 pb-24">
        <form onSubmit={onSubmit} className="w-full max-w-[22rem] text-center">
          <h1 className="font-serif text-5xl tracking-[-0.03em] text-white" style={{ fontWeight: 450 }}>
            {isRegister ? 'Créer un compte' : 'Connexion'}
          </h1>
          <p className="mt-3 text-sm text-white/65">
            {isRegister ? 'Un email et un mot de passe suffisent.' : 'Retrouve tes conversations.'}
          </p>

          <label className="mt-8 block text-left text-[13px] text-white/70">
            Email
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="landing-input mt-1.5 h-11 w-full rounded-full border border-white/15 bg-black/45 px-4 text-sm text-white outline-none backdrop-blur-sm placeholder:text-white/35 focus:border-white/55"
            />
          </label>
          <label className="mt-4 block text-left text-[13px] text-white/70">
            Mot de passe
            <input
              type="password"
              name="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="landing-input mt-1.5 h-11 w-full rounded-full border border-white/15 bg-black/45 px-4 text-sm text-white outline-none backdrop-blur-sm placeholder:text-white/35 focus:border-white/55"
            />
          </label>

          {error ? <p className="mt-4 text-sm text-[#ffb4ae]" role="alert">{error}</p> : null}

          <button
            type="submit"
            disabled={pending}
            className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-full bg-white text-sm font-medium text-[#111] transition-transform hover:scale-[1.01] disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? 'Un instant…' : isRegister ? 'Créer le compte' : 'Se connecter'}
          </button>

          <p className="mt-5 text-sm text-white/60">
            {isRegister ? 'Déjà un compte ? ' : 'Pas encore de compte ? '}
            <Link to={isRegister ? '/login' : '/register'} state={location.state} className="text-white underline-offset-4 hover:underline">
              {isRegister ? 'Se connecter' : 'Créer un compte'}
            </Link>
          </p>
        </form>
      </main>
    </SiteFrame>
  )
}
