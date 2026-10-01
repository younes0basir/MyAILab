import { Link, useLocation } from 'react-router-dom'
import GradientWaves from './GradientWaves.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

const NAV = [
  { href: '/#produit', label: 'Produit' },
  { href: '/#exemples', label: 'Exemples' },
  { href: '/#tarifs', label: 'Tarifs' },
]

export function SiteFrame({ children }) {
  const { user } = useAuth()
  const { pathname } = useLocation()

  let action = { to: '/login', label: 'Se connecter' }
  if (user) action = { to: '/app', label: 'Ouvrir le chat' }
  else if (pathname === '/login') action = { to: '/register', label: 'Commencer' }

  return (
    <div className="relative flex min-h-full flex-col overflow-hidden bg-[#050605] text-white">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[58%]"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent, #000 26%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 26%)',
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
          brightness={1.12}
          opacity={1}
          mouseInteraction={false}
          parallaxStrength={0.35}
          grain
          grainIntensity={0.1}
          className="absolute inset-0"
        />
      </div>

      <header className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 py-5 sm:px-8">
        <nav className="hidden items-center gap-6 text-[13px] text-white/75 md:flex" aria-label="Pages">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-white">
              {item.label}
            </a>
          ))}
        </nav>
        <Link to="/" className="flex items-center gap-2 justify-self-center font-serif text-[1.35rem] tracking-tight text-white" style={{ fontWeight: 550 }}>
          <LogoMark />
          MyAILab
        </Link>
        <div className="justify-self-end">
          <Link
            to={action.to}
            className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[13px] font-medium text-[#111] transition-transform hover:scale-[1.02]"
          >
            {action.label}
          </Link>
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
