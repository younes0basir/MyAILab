import { Link, useLocation } from 'react-router-dom'
import GradientWaves from './GradientWaves.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

const pillClass = 'inline-flex h-10 items-center rounded-full bg-[#e7e9ee] px-4 text-sm font-medium text-[#1c1e22] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white'

export function SiteFrame({ children }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const auth = pathname === '/login' || pathname === '/register'

  return (
    <div className="relative flex min-h-full flex-col overflow-x-hidden overflow-y-auto scroll-smooth bg-[#050605] text-white">
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 ${auth ? 'h-[38%]' : 'h-[58%]'}`}
        style={{
          maskImage: auth
            ? 'linear-gradient(to bottom, transparent 0%, #000 42%)'
            : 'linear-gradient(to bottom, transparent, #000 26%)',
          WebkitMaskImage: auth
            ? 'linear-gradient(to bottom, transparent 0%, #000 42%)'
            : 'linear-gradient(to bottom, transparent, #000 26%)',
        }}
      >
        <GradientWaves
          horizonColor="#000000"
          waveColor="#1DBA3A"
          crestColor="#9AF56A"
          speed={0.42}
          amplitude={3}
          waveScale={0.58}
          waveRatio={0.88}
          swell={30}
          turbulence={18}
          tilt={1.08}
          zoom={1.08}
          height={5.4}
          fogDepth={24}
          detail="low"
          brightness={auth ? 0.85 : 1.12}
          opacity={1}
          mouseInteraction={false}
          parallaxStrength={0.35}
          grain
          grainIntensity={0.1}
          className="absolute inset-0"
        />
      </div>

      <header className="relative z-20 px-3 pt-4 sm:px-5 sm:pt-5">
        <div className="mx-auto flex h-[60px] max-w-6xl items-center justify-between rounded-full border border-white/8 bg-[#171e28]/92 px-2.5 shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-md sm:px-3">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-full py-1 pr-3 pl-2.5 font-serif text-[1.2rem] tracking-tight text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            style={{ fontWeight: 550 }}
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
                    className={`${pathname === '/register' ? 'inline-flex' : 'hidden sm:inline-flex'} h-10 items-center rounded-full px-3 text-sm text-white/90 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}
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
