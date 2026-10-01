import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { SiteFrame } from '../components/SiteFrame.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { ApiError } from '../lib/api.js'

const fieldClass = 'landing-input h-12 w-full rounded-2xl border border-white/10 bg-[#161615] pl-11 pr-4 text-sm text-white outline-none transition-colors placeholder:text-white/28 focus:border-white/45'

export function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, ready, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const next = typeof location.state?.from === 'string' ? location.state.from : '/app'
  const passwordReady = password.length >= 8

  useEffect(() => {
    setError('')
    setShowPassword(false)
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
      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <form
          onSubmit={onSubmit}
          className="w-full max-w-[400px] rounded-3xl border border-white/10 bg-[#10100f] px-6 py-8 shadow-[0_30px_80px_rgba(0,0,0,0.55)] sm:px-8"
        >
          <h1 className="text-center font-serif text-[2.5rem] leading-none tracking-[-0.03em] text-white" style={{ fontWeight: 450 }}>
            {isRegister ? 'Créer un compte' : 'Connexion'}
          </h1>
          <p className="mt-3 text-center text-sm leading-relaxed text-white/60">
            {isRegister ? 'Un email et un mot de passe suffisent.' : 'Entre pour retrouver tes conversations.'}
          </p>

          <div className="mt-8">
            <label htmlFor="email" className="text-[13px] text-white/70">Email</label>
            <div className="relative mt-2">
              <Mail size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-white/40" />
              <input
                id="email"
                type="email"
                name="email"
                autoComplete="email"
                autoFocus
                required
                placeholder="toi@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="password" className="text-[13px] text-white/70">Mot de passe</label>
            <div className="relative mt-2">
              <Lock size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-white/40" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                minLength={8}
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${fieldClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                className="absolute top-1/2 right-1.5 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-white/45 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {showPassword ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
              </button>
            </div>
            {isRegister ? (
              <p className={`mt-2 text-[12px] ${password.length === 0 ? 'text-white/40' : passwordReady ? 'text-[#b6f5a8]' : 'text-white/55'}`}>
                {password.length === 0
                  ? '8 caractères minimum.'
                  : passwordReady
                    ? 'Longueur suffisante.'
                    : `Encore ${8 - password.length} caractère${8 - password.length > 1 ? 's' : ''}.`}
              </p>
            ) : null}
          </div>

          {error ? (
            <p className="mt-4 rounded-2xl border border-[#ffb4ae]/25 bg-[#ffb4ae]/10 px-3 py-2 text-sm text-[#ffd0cc]" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="mt-7 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-white text-sm font-medium text-[#111] transition-colors hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? 'Un instant…' : isRegister ? 'Créer le compte' : 'Se connecter'}
          </button>

          <p className="mt-5 text-center text-sm text-white/60">
            {isRegister ? 'Déjà un compte ? ' : 'Pas encore de compte ? '}
            <Link
              to={isRegister ? '/login' : '/register'}
              state={location.state}
              className="text-white underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {isRegister ? 'Se connecter' : 'Créer un compte'}
            </Link>
          </p>
        </form>
      </main>
    </SiteFrame>
  )
}
