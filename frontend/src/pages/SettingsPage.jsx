import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { CREATION_MODES } from '../components/CreationMode.jsx'
import { IMAGE_MODELS } from '../data/imageModels.js'
import { ApiError } from '../lib/api.js'
import {
  changeAccountPassword,
  deleteAccount,
  fetchAccountSessions,
  fetchAccountSettings,
  revokeOtherSessions,
  revokeSession,
  updateAccountSettings,
} from '../lib/accountService.js'

const fieldClass =
  'h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted focus:border-[color-mix(in_srgb,var(--ink)_35%,var(--line))] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--ink)_10%,transparent)]'

const labelClass = 'text-xs font-medium text-muted'

function formatWhen(value) {
  if (!value) return '—'
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  } catch {
    return String(value)
  }
}

function sessionLabel(session) {
  const agent = session.userAgent?.trim()
  if (!agent) return 'Unknown device'
  if (agent.length <= 56) return agent
  return `${agent.slice(0, 53)}…`
}

export function SettingsPage() {
  const navigate = useNavigate()
  const { user, logout, applySettingsUser } = useAuth()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [timezone, setTimezone] = useState('UTC')
  const [locale, setLocale] = useState('en')
  const [defaultMode, setDefaultMode] = useState('chat')
  const [defaultImageModelId, setDefaultImageModelId] = useState('flux-klein-4b')
  const [profilePending, setProfilePending] = useState(false)
  const [profileError, setProfileError] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordPending, setPasswordPending] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  const [sessions, setSessions] = useState([])
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [sessionsError, setSessionsError] = useState('')
  const [sessionsPending, setSessionsPending] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deletePending, setDeletePending] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true)
    setSessionsError('')
    try {
      const data = await fetchAccountSessions()
      setSessions(data.sessions ?? [])
    } catch (err) {
      setSessionsError(err instanceof ApiError ? err.message : 'Could not load sessions.')
    } finally {
      setSessionsLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setLoadError('')
      try {
        const data = await fetchAccountSettings()
        if (cancelled) return
        const settings = data.settings
        setFirstName(settings.firstName ?? '')
        setLastName(settings.lastName ?? '')
        setUsername(settings.username ?? '')
        setTimezone(settings.timezone ?? 'UTC')
        setLocale(settings.locale ?? 'en')
        setDefaultMode(settings.preferences?.defaultCreationMode ?? 'chat')
        setDefaultImageModelId(settings.preferences?.defaultImageModelId ?? 'flux-klein-4b')
        applySettingsUser(settings)
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof ApiError ? err.message : 'Could not load settings.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    loadSessions()
    return () => {
      cancelled = true
    }
  }, [applySettingsUser, loadSessions])

  async function saveProfile(event) {
    event.preventDefault()
    setProfilePending(true)
    setProfileError('')
    setNotice('')
    try {
      const data = await updateAccountSettings({
        firstName,
        lastName,
        username: username.trim() || null,
        timezone,
        locale,
        preferences: {
          defaultCreationMode: defaultMode,
          defaultImageModelId: defaultImageModelId || null,
        },
      })
      applySettingsUser(data.settings)
      setNotice('Settings saved.')
    } catch (err) {
      setProfileError(err instanceof ApiError ? err.message : 'Could not save settings.')
    } finally {
      setProfilePending(false)
    }
  }

  async function savePassword(event) {
    event.preventDefault()
    setPasswordPending(true)
    setPasswordError('')
    setNotice('')
    try {
      await changeAccountPassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setNotice('Password updated.')
      await loadSessions()
    } catch (err) {
      setPasswordError(err instanceof ApiError ? err.message : 'Could not update password.')
    } finally {
      setPasswordPending(false)
    }
  }

  async function revokeOne(sessionId) {
    setSessionsPending(true)
    setSessionsError('')
    try {
      await revokeSession(sessionId)
      await loadSessions()
      setNotice('Session revoked.')
    } catch (err) {
      setSessionsError(err instanceof ApiError ? err.message : 'Could not revoke session.')
    } finally {
      setSessionsPending(false)
    }
  }

  async function revokeOthers() {
    setSessionsPending(true)
    setSessionsError('')
    try {
      await revokeOtherSessions()
      await loadSessions()
      setNotice('Signed out on other devices.')
    } catch (err) {
      setSessionsError(err instanceof ApiError ? err.message : 'Could not revoke sessions.')
    } finally {
      setSessionsPending(false)
    }
  }

  async function confirmDelete() {
    setDeletePending(true)
    setDeleteError('')
    try {
      await deleteAccount({ password: deletePassword })
      setDeleteOpen(false)
      await logout()
      navigate('/', { replace: true })
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Could not delete account.')
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <header className="sticky top-0 z-10 border-b border-line bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-2 px-4">
          <Link
            to="/app"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            aria-label="Back to chat"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <h1 className="text-sm font-semibold tracking-tight">Account settings</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Loading settings…
          </p>
        ) : null}

        {loadError ? (
          <p className="rounded-xl border border-line bg-surface px-3 py-2 text-sm text-danger" role="alert">
            {loadError}
          </p>
        ) : null}

        {notice ? (
          <p className="mb-6 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink" role="status">
            {notice}
          </p>
        ) : null}

        {!loading && !loadError ? (
          <div className="space-y-10">
            <section aria-labelledby="profile-heading">
              <h2 id="profile-heading" className="text-base font-semibold tracking-tight">
                Profile
              </h2>
              <p className="mt-1 text-sm text-muted">{user?.email}</p>

              <form onSubmit={saveProfile} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="firstName" className={labelClass}>First name</label>
                    <input
                      id="firstName"
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                      autoComplete="given-name"
                      className={`${fieldClass} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label htmlFor="lastName" className={labelClass}>Last name</label>
                    <input
                      id="lastName"
                      value={lastName}
                      onChange={(event) => setLastName(event.target.value)}
                      autoComplete="family-name"
                      className={`${fieldClass} mt-1.5`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="username" className={labelClass}>Username</label>
                  <input
                    id="username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="username"
                    placeholder="optional"
                    className={`${fieldClass} mt-1.5`}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="timezone" className={labelClass}>Timezone</label>
                    <select
                      id="timezone"
                      value={timezone}
                      onChange={(event) => setTimezone(event.target.value)}
                      className={`${fieldClass} mt-1.5 cursor-pointer`}
                    >
                      <option value="UTC">UTC</option>
                      <option value="Europe/Paris">Europe/Paris</option>
                      <option value="Europe/London">Europe/London</option>
                      <option value="America/New_York">America/New_York</option>
                      <option value="America/Los_Angeles">America/Los_Angeles</option>
                      <option value="Asia/Tokyo">Asia/Tokyo</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="locale" className={labelClass}>Language</label>
                    <select
                      id="locale"
                      value={locale}
                      onChange={(event) => setLocale(event.target.value)}
                      className={`${fieldClass} mt-1.5 cursor-pointer`}
                    >
                      <option value="en">English</option>
                      <option value="fr">Français</option>
                    </select>
                  </div>
                </div>

                <div className="border-t border-line pt-4">
                  <h3 className="text-sm font-medium">Defaults</h3>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="defaultMode" className={labelClass}>Creation mode</label>
                      <select
                        id="defaultMode"
                        value={defaultMode}
                        onChange={(event) => setDefaultMode(event.target.value)}
                        className={`${fieldClass} mt-1.5 cursor-pointer`}
                      >
                        {CREATION_MODES.map((item) => (
                          <option key={item.id} value={item.id}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="defaultImageModel" className={labelClass}>Image model</label>
                      <select
                        id="defaultImageModel"
                        value={defaultImageModelId}
                        onChange={(event) => setDefaultImageModelId(event.target.value)}
                        className={`${fieldClass} mt-1.5 cursor-pointer`}
                      >
                        {IMAGE_MODELS.map((model) => (
                          <option key={model.id} value={model.id}>{model.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {profileError ? (
                  <p className="text-sm text-danger" role="alert">{profileError}</p>
                ) : null}

                <button
                  type="submit"
                  disabled={profilePending}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl bg-accent px-4 text-sm font-medium text-accent-ink transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
                >
                  {profilePending ? 'Saving…' : 'Save changes'}
                </button>
              </form>
            </section>

            <section aria-labelledby="password-heading" className="border-t border-line pt-8">
              <h2 id="password-heading" className="text-base font-semibold tracking-tight">
                Password
              </h2>
              <form onSubmit={savePassword} className="mt-5 max-w-md space-y-4">
                <div>
                  <label htmlFor="currentPassword" className={labelClass}>Current password</label>
                  <input
                    id="currentPassword"
                    type="password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                    className={`${fieldClass} mt-1.5`}
                  />
                </div>
                <div>
                  <label htmlFor="newPassword" className={labelClass}>New password</label>
                  <input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className={`${fieldClass} mt-1.5`}
                  />
                </div>
                {passwordError ? (
                  <p className="text-sm text-danger" role="alert">{passwordError}</p>
                ) : null}
                <button
                  type="submit"
                  disabled={passwordPending}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-medium transition-colors hover:bg-hover disabled:cursor-wait disabled:opacity-60"
                >
                  {passwordPending ? 'Updating…' : 'Update password'}
                </button>
              </form>
            </section>

            <section aria-labelledby="sessions-heading" className="border-t border-line pt-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="sessions-heading" className="text-base font-semibold tracking-tight">
                  Sessions
                </h2>
                <button
                  type="button"
                  disabled={sessionsPending || sessionsLoading}
                  onClick={revokeOthers}
                  className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-line px-3 text-xs font-medium transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Sign out other devices
                </button>
              </div>

              {sessionsLoading ? (
                <p className="mt-4 text-sm text-muted">Loading sessions…</p>
              ) : null}
              {sessionsError ? (
                <p className="mt-4 text-sm text-danger" role="alert">{sessionsError}</p>
              ) : null}

              <ul className="mt-4 space-y-2">
                {sessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {sessionLabel(session)}
                        {session.current ? (
                          <span className="ml-2 rounded-full bg-canvas px-2 py-0.5 text-[10px] font-medium text-muted">
                            This device
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Last active {formatWhen(session.lastActivityAt || session.createdAt)}
                      </p>
                    </div>
                    {!session.current ? (
                      <button
                        type="button"
                        disabled={sessionsPending}
                        onClick={() => revokeOne(session.id)}
                        className="h-8 cursor-pointer rounded-lg px-2.5 text-xs text-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="danger-heading" className="border-t border-line pt-8 pb-12">
              <h2 id="danger-heading" className="text-base font-semibold tracking-tight text-danger">
                Delete account
              </h2>
              <p className="mt-2 max-w-lg text-sm text-muted">
                Permanently remove your account and sign out everywhere. This cannot be undone.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDeletePassword('')
                  setDeleteError('')
                  setDeleteOpen(true)
                }}
                className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-xl border border-danger/30 px-4 text-sm font-medium text-danger transition-colors hover:bg-danger/10"
              >
                Delete account…
              </button>
            </section>
          </div>
        ) : null}
      </main>

      {deleteOpen ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink/30 p-4" onMouseDown={() => !deletePending && setDeleteOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="panel-shadow w-full max-w-sm rounded-2xl border border-line bg-surface p-5"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="delete-title" className="text-base font-semibold tracking-tight">Delete account?</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Enter your password to confirm. Your account will be marked deleted and all sessions cleared.
            </p>
            <label htmlFor="deletePassword" className={`${labelClass} mt-4 block`}>Password</label>
            <input
              id="deletePassword"
              type="password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              autoComplete="current-password"
              className={`${fieldClass} mt-1.5`}
            />
            {deleteError ? (
              <p className="mt-2 text-sm text-danger" role="alert">{deleteError}</p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deletePending}
                onClick={() => setDeleteOpen(false)}
                className="h-10 cursor-pointer rounded-xl px-3 text-sm transition-colors hover:bg-hover"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletePending || !deletePassword}
                onClick={confirmDelete}
                className="h-10 cursor-pointer rounded-xl bg-[#8c2f2c] px-3 text-sm font-medium text-white disabled:opacity-60"
              >
                {deletePending ? 'Deleting…' : 'Delete account'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
