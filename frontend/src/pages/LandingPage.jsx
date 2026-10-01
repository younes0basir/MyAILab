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
      <main id="produit" className="flex flex-1 flex-col items-center justify-center px-6 pb-28 text-center">
        <h1
          className="font-serif text-[clamp(3.4rem,10vw,7.25rem)] leading-[0.92] tracking-[-0.035em] text-white"
          style={{ fontWeight: 450 }}
        >
          MyAILab
        </h1>
        <p className="mt-5 max-w-[34rem] text-[15px] leading-relaxed text-white/72">
          Parle, crée une image, tourne un clip.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to={start}
            className="inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-[#111] transition-transform hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Commencer
          </Link>
          <a
            href="#exemples"
            className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-black/40 px-5 text-sm text-white backdrop-blur-sm transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Voir un exemple
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </main>

      <footer className="relative z-10 px-6 pb-10 text-center">
        <div id="exemples" className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-black/40 px-5 py-5 backdrop-blur-md">
          <p className="text-[13px] text-white/80">
            Chat, image et vidéo dans le même fil.
          </p>
          <ul className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {MODES.map((mode) => (
              <li key={mode} className="rounded-full border border-white/10 bg-white/5 px-4 py-1.5 font-serif text-[15px] tracking-tight text-white" style={{ fontWeight: 450 }}>
                {mode}
              </li>
            ))}
          </ul>
          <p id="tarifs" className="mt-4 text-[12px] tracking-wide text-white/55">
            Bêta ouverte — l’accès est gratuit pour l’instant.
          </p>
        </div>
      </footer>
    </SiteFrame>
  )
}
