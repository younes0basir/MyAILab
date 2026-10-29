import { Link, useLocation } from 'react-router-dom'
import GradientWaves from './GradientWaves.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

const pillClass = 'inline-flex h-10 items-center rounded-[10px] bg-accent px-4 text-sm font-medium text-accent-ink transition-colors duration-200 hover:bg-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

export function SiteFrame({ children }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const auth = pathname === '/login' || pathname === '/register'

  return (
    <div className="relative flex min-h-full flex-col overflow-x-hidden overflow-y-auto scroll-smooth bg-canvas text-ink">
      <div className="mica-canvas pointer-events-none absolute inset-0 z-0" aria-hidden="true" />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 ${auth ? 'h-[28%]' : 'h-[36%]'}`}
        style={{
          maskImage: 'linear-gradient(to bottom, transparent, #000 40%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 40%)',
        }}
      >
        <GradientWaves
          horizonColor="#F8F9FC"
          waveColor="#93C5FD"
          crestColor="#FFFFFF"
          speed={0.28}
          amplitude={2.2}
          waveScale={0.5}
          waveRatio={0.88}
          swell={22}
          turbulence={10}
          tilt={1.04}
          zoom={1.04}
          height={4.2}
          fogDepth={28}
          detail="low"
          brightness={1.15}
          opacity={0.55}
          mouseInteraction={false}
          parallaxStrength={0.2}
          grain
          grainIntensity={0.03}
          className="absolute inset-0"
        />
      </div>

      <header className="relative z-20 px-3 pt-4 sm:px-5 sm:pt-5">
        <div className="acrylic-panel mx-auto flex h-14 w-full max-w-6xl min-w-0 items-center justify-between gap-2 rounded-xl border border-line px-2.5 shadow-[0_1px_2px_rgba(32,33,36,0.04),0_8px_24px_rgba(32,33,36,0.06)] sm:px-3">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-[10px] py-1 pr-3 pl-2 text-[1.05rem] font-semibold tracking-tight text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <LogoMark />
            MyAILab
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <Link to="/app" className={pillClass}>Ouvrir le chat</Link>
            ) : (
              <>
                {pathname !== '/login' ? (
                  <Link
                    to="/login"
                    className={`${pathname === '/register' ? 'inline-flex' : 'hidden sm:inline-flex'} h-10 items-center rounded-[10px] px-3 text-sm text-muted transition-colors duration-200 hover:bg-hover hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
                  >
                    Connexion
                  </Link>
                ) : null}
                {pathname !== '/register' ? (
                  <Link to="/register" className={pillClass}>
                    {pathname === '/login' ? 'Créer un compte' : 'Commencer'}
                  </Link>
                ) : null}
              </>
            )}
          </div>
        </div>
      </header>

      <div className="relative z-10 flex flex-1 flex-col">{children}</div>
    </div>
  )
}

function LogoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="shrink-0">
      <circle cx="11" cy="11" r="9.25" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <circle cx="11" cy="11" r="2.2" fill="currentColor" />
    </svg>
  )
}
