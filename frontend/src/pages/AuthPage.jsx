import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Mail, UserRound } from 'lucide-react'
import { SiteFrame } from '../components/SiteFrame.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { ApiError } from '../lib/api.js'

const fieldClass = 'landing-input h-12 w-full rounded-[10px] border border-line bg-surface pl-11 pr-4 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted focus:border-accent focus:shadow-[0_0_0_4px_rgba(37,99,235,0.14)]'
const USERNAME_RE = /^[a-zA-Z0-9_]{3,50}$/
const socialClass = 'inline-flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-[10px] border border-line bg-surface text-sm text-ink transition-colors duration-200 hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line))] hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}

function GitHubMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="text-ink">
      <path fill="currentColor" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.56 9.56 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  )
}

export function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, ready, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const next = typeof location.state?.from === 'string' ? location.state.from : '/app'
  const passwordReady = password.length >= 8
  const usernameReady = USERNAME_RE.test(username)

  useEffect(() => {
    setError('')
    setShowPassword(false)
    setUsername('')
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
    if (isRegister && !USERNAME_RE.test(username.trim())) {
      setError("Le nom d'utilisateur doit contenir 3 à 50 caractères (lettres, chiffres, underscore).")
      return
    }
    setPending(true)
    try {
      if (isRegister) await register(email, password, username.trim())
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
      <main className="flex w-full flex-1 flex-col px-4 py-6 sm:px-6">
        <form
          onSubmit={onSubmit}
          className="mx-auto my-auto w-full max-w-[400px] rounded-xl border border-line bg-surface px-6 py-6 shadow-[0_1px_2px_rgba(32,33,36,0.04),0_16px_40px_rgba(32,33,36,0.08)] sm:px-8"
        >
          <h1 className="text-center text-[2rem] leading-none font-semibold tracking-[-0.03em] text-ink">
            {isRegister ? 'Créer un compte' : 'Connexion'}
          </h1>
          <p className="mt-3 text-center text-sm leading-relaxed text-muted">
            {isRegister ? 'Google, GitHub, ou un email.' : 'Entre pour retrouver tes conversations.'}
          </p>

          <div className="mt-8 flex flex-col gap-3">
            <button type="button" className={socialClass}>
              <GoogleMark />
              Continuer avec Google
            </button>
            <button type="button" className={socialClass}>
              <GitHubMark />
              Continuer avec GitHub
            </button>
          </div>

          <div className="mt-6 flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            <span className="text-xs tracking-wide text-muted">ou</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          {isRegister ? (
            <div className="mt-6">
              <label htmlFor="username" className="text-[13px] font-medium text-ink">Nom d'utilisateur</label>
              <div className="relative mt-2">
                <UserRound size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
                <input
                  id="username"
                  type="text"
                  name="username"
                  autoComplete="username"
                  autoFocus
                  required
                  minLength={3}
                  maxLength={50}
                  pattern="[A-Za-z0-9_]{3,50}"
                  placeholder="adnane"
                  value={username}
                  onChange={(event) => setUsername(event.target.value.trim())}
                  className={fieldClass}
                />
              </div>
              <p className={`mt-2 text-[12px] ${username.length === 0 ? 'text-muted' : usernameReady ? 'text-success' : 'text-warning'}`}>
                {username.length === 0
                  ? '3 à 50 caractères : lettres, chiffres, _.'
                  : usernameReady
                    ? 'Format valide.'
                    : username.length < 3
                      ? `Encore ${3 - username.length} caractère${3 - username.length > 1 ? 's' : ''}.`
                      : 'Lettres, chiffres et _ uniquement.'}
              </p>
            </div>
          ) : null}

          <div className={isRegister ? 'mt-4' : 'mt-6'}>
            <label htmlFor="email" className="text-[13px] font-medium text-ink">Email</label>
            <div className="relative mt-2">
              <Mail size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
              <input
                id="email"
                type="email"
                name="email"
                autoComplete="email"
                autoFocus={!isRegister}
                required
                placeholder="toi@email.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="password" className="text-[13px] font-medium text-ink">Mot de passe</label>
            <div className="relative mt-2">
              <Lock size={16} strokeWidth={1.75} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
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
                className="absolute top-1/2 right-1.5 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {showPassword ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
              </button>
            </div>
            {isRegister ? (
              <p className={`mt-2 text-[12px] ${password.length === 0 ? 'text-muted' : passwordReady ? 'text-success' : 'text-warning'}`}>
                {password.length === 0
                  ? '8 caractères minimum.'
                  : passwordReady
                    ? 'Longueur suffisante.'
                    : `Encore ${8 - password.length} caractère${8 - password.length > 1 ? 's' : ''}.`}
              </p>
            ) : null}
          </div>

          {error ? (
            <p className="mt-4 rounded-[10px] border border-danger/25 bg-danger/8 px-3 py-2 text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="mt-7 inline-flex h-12 w-full cursor-pointer items-center justify-center rounded-[10px] bg-accent text-sm font-medium text-accent-ink transition-colors duration-200 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-70"
          >
            {pending ? 'Un instant…' : isRegister ? 'Créer le compte' : 'Se connecter'}
          </button>

          <p className="mt-5 text-center text-sm text-muted">
            {isRegister ? 'Déjà un compte ? ' : 'Pas encore de compte ? '}
            <Link
              to={isRegister ? '/login' : '/register'}
              state={location.state}
              className="font-medium text-accent underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {isRegister ? 'Se connecter' : 'Créer un compte'}
            </Link>
          </p>
        </form>
      </main>
    </SiteFrame>
  )
}
