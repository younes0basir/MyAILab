import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft,
  CreditCard,
  KeyRound,
  Loader2,
  Lock,
  MonitorSmartphone,
  SlidersHorizontal,
  Trash2,
  UserRound,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { CREATION_MODES } from '../components/CreationMode.jsx'
import { IMAGE_MODELS } from '../data/imageModels.js'
import { ApiError } from '../lib/api.js'
import { ApiKeysSection } from '../components/settings/ApiKeysSection.jsx'
import { SettingsNav } from '../components/settings/SettingsNav.jsx'
import { SettingsProfileHero } from '../components/settings/SettingsProfileHero.jsx'
import { SettingsReveal } from '../components/settings/SettingsReveal.jsx'
import { SettingsSection } from '../components/settings/SettingsSection.jsx'
import { SettingsToast } from '../components/settings/SettingsToast.jsx'
import { SubscriptionSection } from '../components/settings/SubscriptionSection.jsx'
import {
  settingsDangerBtnClass,
  settingsFieldClass,
  settingsGhostBtnClass,
  settingsLabelClass,
  settingsPrimaryBtnClass,
  settingsSecondaryBtnClass,
} from '../components/settings/settingsStyles.js'
import {
  changeAccountPassword,
  deleteAccount,
  fetchAccountBilling,
  fetchAccountSessions,
  fetchAccountSettings,
  revokeOtherSessions,
  revokeSession,
  updateAccountSettings,
} from '../lib/accountService.js'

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

const NAV_ITEMS = [
  { id: 'settings-profile', label: 'Profile', icon: UserRound },
  { id: 'settings-plan', label: 'Plan & credits', icon: CreditCard },
  { id: 'settings-api-keys', label: 'API keys', icon: KeyRound },
  { id: 'settings-security', label: 'Security', icon: Lock },
  { id: 'settings-sessions', label: 'Sessions', icon: MonitorSmartphone },
  { id: 'settings-danger', label: 'Delete account', icon: Trash2 },
]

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

  const [billing, setBilling] = useState(null)
  const [billingLoading, setBillingLoading] = useState(true)
  const [billingError, setBillingError] = useState('')
  const [preferOwnKeys, setPreferOwnKeys] = useState({})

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
        setPreferOwnKeys(
          settings.preferences?.preferOwnKeys && typeof settings.preferences.preferOwnKeys === 'object'
            ? settings.preferences.preferOwnKeys
            : {},
        )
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
    ;(async () => {
      setBillingLoading(true)
      setBillingError('')
      try {
        const data = await fetchAccountBilling()
        if (!cancelled) setBilling(data.billing ?? null)
      } catch (err) {
        if (!cancelled) {
          setBillingError(err instanceof ApiError ? err.message : 'Could not load subscription.')
        }
      } finally {
        if (!cancelled) setBillingLoading(false)
      }
    })()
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
      setNotice('Profile saved.')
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
    <div className="relative min-h-dvh bg-canvas text-ink">
      <div className="settings-ambient" aria-hidden="true">
        <div className="settings-ambient-orb settings-ambient-orb--a" />
        <div className="settings-ambient-orb settings-ambient-orb--b" />
      </div>

      <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link
            to="/app"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-muted transition-colors hover:border-line hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            aria-label="Back to studio"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold tracking-tight">Settings</h1>
            <p className="truncate text-xs text-muted">Account, billing, and integrations</p>
          </div>
        </div>
      </header>

      {notice ? (
        <SettingsToast message={notice} onDone={() => setNotice('')} />
      ) : null}

      <main className="relative z-[1] mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-muted">
            <Loader2 className="settings-loading-pulse h-8 w-8 animate-spin" aria-hidden="true" />
            Loading your settings…
          </div>
        ) : null}

        {loadError ? (
          <p
            className="rounded-2xl border border-danger/25 bg-danger/5 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {loadError}
          </p>
        ) : null}

        {!loading && !loadError ? (
          <div className="lg:grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <aside className="mb-8 lg:sticky lg:top-24 lg:mb-0 lg:self-start">
              <SettingsReveal delay={0}>
                <p className="mb-3 hidden text-[11px] font-medium uppercase tracking-wider text-muted lg:block">
                  Jump to
                </p>
                <SettingsNav items={NAV_ITEMS} />
              </SettingsReveal>
            </aside>

            <div className="space-y-6 pb-16">
              <SettingsReveal delay={40}>
                <SettingsProfileHero
                  email={user?.email}
                  firstName={firstName}
                  lastName={lastName}
                  username={username}
                  planName={billing?.plan?.name ?? null}
                />
              </SettingsReveal>

              <SettingsReveal delay={80}>
                <SettingsSection
                  id="settings-profile"
                  icon={UserRound}
                  title="Profile & defaults"
                  description="How you appear in the studio and what opens by default when you create."
                >
                <form onSubmit={saveProfile} className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="firstName" className={settingsLabelClass}>First name</label>
                      <input
                        id="firstName"
                        value={firstName}
                        onChange={(event) => setFirstName(event.target.value)}
                        autoComplete="given-name"
                        className={`${settingsFieldClass} mt-1.5`}
                      />
                    </div>
                    <div>
                      <label htmlFor="lastName" className={settingsLabelClass}>Last name</label>
                      <input
                        id="lastName"
                        value={lastName}
                        onChange={(event) => setLastName(event.target.value)}
                        autoComplete="family-name"
                        className={`${settingsFieldClass} mt-1.5`}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="username" className={settingsLabelClass}>Username</label>
                    <input
                      id="username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      autoComplete="username"
                      placeholder="Optional public handle"
                      className={`${settingsFieldClass} mt-1.5`}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="timezone" className={settingsLabelClass}>Timezone</label>
                      <select
                        id="timezone"
                        value={timezone}
                        onChange={(event) => setTimezone(event.target.value)}
                        className={`${settingsFieldClass} mt-1.5 cursor-pointer`}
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
                      <label htmlFor="locale" className={settingsLabelClass}>Language</label>
                      <select
                        id="locale"
                        value={locale}
                        onChange={(event) => setLocale(event.target.value)}
                        className={`${settingsFieldClass} mt-1.5 cursor-pointer`}
                      >
                        <option value="en">English</option>
                        <option value="fr">Français</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl border border-line bg-canvas/40 p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <SlidersHorizontal className="h-4 w-4 text-muted" aria-hidden="true" />
                      Studio defaults
                    </div>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="defaultMode" className={settingsLabelClass}>Creation mode</label>
                        <select
                          id="defaultMode"
                          value={defaultMode}
                          onChange={(event) => setDefaultMode(event.target.value)}
                          className={`${settingsFieldClass} mt-1.5 cursor-pointer`}
                        >
                          {CREATION_MODES.map((item) => (
                            <option key={item.id} value={item.id}>{item.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="defaultImageModel" className={settingsLabelClass}>Image model</label>
                        <select
                          id="defaultImageModel"
                          value={defaultImageModelId}
                          onChange={(event) => setDefaultImageModelId(event.target.value)}
                          className={`${settingsFieldClass} mt-1.5 cursor-pointer`}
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

                  <button type="submit" disabled={profilePending} className={settingsPrimaryBtnClass}>
                    {profilePending ? 'Saving…' : 'Save profile'}
                  </button>
                </form>
                </SettingsSection>
              </SettingsReveal>

              <SettingsReveal delay={120}>
              <SettingsSection
                id="settings-plan"
                icon={CreditCard}
                title="Plan & credits"
                description="Subscription status, credit balance, and monthly studio limits."
              >
                <SubscriptionSection
                  billing={billing}
                  loading={billingLoading}
                  error={billingError}
                />
              </SettingsSection>
              </SettingsReveal>

              <SettingsReveal delay={160}>
              <SettingsSection
                id="settings-api-keys"
                icon={KeyRound}
                title="Provider API keys"
                description="Connect NVIDIA and Agnes for image, chat, and video. Expand a provider to add keys, see models, and choose your key vs platform fallback."
              >
                <ApiKeysSection
                  preferOwnKeys={preferOwnKeys}
                  onPreferOwnKeysChange={setPreferOwnKeys}
                  onNotice={setNotice}
                />
              </SettingsSection>
              </SettingsReveal>

              <SettingsReveal delay={200}>
              <SettingsSection
                id="settings-security"
                icon={Lock}
                title="Password"
                description="Update your sign-in password. Other sessions stay active until you revoke them."
              >
                <form onSubmit={savePassword} className="max-w-md space-y-4">
                  <div>
                    <label htmlFor="currentPassword" className={settingsLabelClass}>Current password</label>
                    <input
                      id="currentPassword"
                      type="password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                      className={`${settingsFieldClass} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label htmlFor="newPassword" className={settingsLabelClass}>New password</label>
                    <input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      className={`${settingsFieldClass} mt-1.5`}
                    />
                    <p className="mt-1.5 text-xs text-muted">At least 8 characters.</p>
                  </div>
                  {passwordError ? (
                    <p className="text-sm text-danger" role="alert">{passwordError}</p>
                  ) : null}
                  <button type="submit" disabled={passwordPending} className={settingsSecondaryBtnClass}>
                    {passwordPending ? 'Updating…' : 'Update password'}
                  </button>
                </form>
              </SettingsSection>
              </SettingsReveal>

              <SettingsReveal delay={240}>
              <SettingsSection
                id="settings-sessions"
                icon={MonitorSmartphone}
                title="Active sessions"
                description="Devices signed in to your account. Revoke anything you do not recognize."
              >
                <div className="mb-4 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={sessionsPending || sessionsLoading}
                    onClick={revokeOthers}
                    className={settingsSecondaryBtnClass}
                  >
                    Sign out other devices
                  </button>
                </div>

                {sessionsLoading ? (
                  <p className="text-sm text-muted">Loading sessions…</p>
                ) : null}
                {sessionsError ? (
                  <p className="text-sm text-danger" role="alert">{sessionsError}</p>
                ) : null}

                <ul className="space-y-2">
                  {sessions.map((session) => (
                    <li
                      key={session.id}
                      className="settings-chip-lift flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-canvas/40 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {sessionLabel(session)}
                          {session.current ? (
                            <span className="ml-2 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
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
                          className={settingsGhostBtnClass}
                        >
                          Revoke
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </SettingsSection>
              </SettingsReveal>

              <SettingsReveal delay={280}>
              <SettingsSection
                id="settings-danger"
                icon={Trash2}
                title="Delete account"
                tone="danger"
                description="Permanently remove your account and sign out everywhere. This cannot be undone."
              >
                <button
                  type="button"
                  onClick={() => {
                    setDeletePassword('')
                    setDeleteError('')
                    setDeleteOpen(true)
                  }}
                  className={settingsDangerBtnClass}
                >
                  Delete account…
                </button>
              </SettingsSection>
              </SettingsReveal>
            </div>
          </div>
        ) : null}
      </main>

      {deleteOpen ? (
        <div
          className="settings-modal-backdrop fixed inset-0 z-[60] grid place-items-center bg-ink/35 p-4 backdrop-blur-[2px]"
          onMouseDown={() => !deletePending && setDeleteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            className="panel-shadow w-full max-w-md rounded-2xl border border-line bg-surface p-6"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <h2 id="delete-title" className="text-lg font-semibold tracking-tight">Delete account?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Enter your password to confirm. Your account will be marked deleted and all sessions cleared.
            </p>
            <label htmlFor="deletePassword" className={`${settingsLabelClass} mt-5 block`}>Password</label>
            <input
              id="deletePassword"
              type="password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              autoComplete="current-password"
              className={`${settingsFieldClass} mt-1.5`}
            />
            {deleteError ? (
              <p className="mt-2 text-sm text-danger" role="alert">{deleteError}</p>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={deletePending}
                onClick={() => setDeleteOpen(false)}
                className={settingsSecondaryBtnClass}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletePending || !deletePassword}
                onClick={confirmDelete}
                className="inline-flex h-11 cursor-pointer items-center rounded-xl bg-[#8c2f2c] px-5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-55"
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
