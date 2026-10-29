import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { SiteFrame } from '../components/SiteFrame.jsx'
import { useAuth } from '../auth/AuthContext.jsx'

const MODES = ['Chat', 'Image', 'Vidéo']

export function LandingPage() {
  const { user } = useAuth()
  const start = user ? '/app' : '/register'

  return (
    <SiteFrame>
      <main id="produit" className="flex min-w-0 flex-1 flex-col items-center justify-center px-4 pb-16 text-center sm:px-6 sm:pb-28">
        <h1 className="text-[clamp(2.75rem,8vw,5.5rem)] leading-[0.95] font-semibold tracking-[-0.035em] text-ink">
          MyAILab
        </h1>
        <p className="mt-5 max-w-[34rem] text-[15px] leading-relaxed text-muted">
          Parle, crée une image, tourne un clip.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={start}
            className="inline-flex h-11 items-center rounded-[10px] bg-accent px-5 text-sm font-medium text-accent-ink transition-[background-color,transform] duration-200 hover:bg-accent-hover active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Commencer
          </Link>
          <a
            href="#exemples"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line bg-surface/80 px-5 text-sm text-ink shadow-sm backdrop-blur-sm transition-colors duration-200 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Voir un exemple
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </main>

      <footer className="relative z-10 px-6 pb-10 text-center">
        <div id="exemples" className="acrylic-panel mx-auto max-w-lg rounded-xl border border-line px-5 py-5 shadow-[0_1px_2px_rgba(32,33,36,0.04),0_8px_24px_rgba(32,33,36,0.06)]">
          <p className="text-[13px] text-ink">
            Chat, image et vidéo dans le même fil.
          </p>
          <ul className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {MODES.map((mode) => (
              <li key={mode} className="rounded-full border border-line bg-accent-soft px-4 py-1.5 text-[13px] font-medium tracking-tight text-accent">
                {mode}
              </li>
            ))}
          </ul>
          <p id="tarifs" className="mt-4 text-[12px] tracking-wide text-muted">
            Bêta ouverte — l’accès est gratuit pour l’instant.
          </p>
        </div>
      </footer>
    </SiteFrame>
  )
}