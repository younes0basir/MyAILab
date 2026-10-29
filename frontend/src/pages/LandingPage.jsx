import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Mail } from 'lucide-react'
import { useAuth } from '../auth/AuthContext.jsx'
import { SiteHeader } from '../components/SiteHeader.jsx'
import './LandingPage.css'

const NAV = [
  { href: '#produit', label: 'Produit' },
  { href: '#approche', label: 'Approche' },
  { href: '#atelier', label: 'Atelier' },
  { href: '#services', label: 'Services' },
]

const ECHOES = [
  { shift: '0.16em', color: '#d9d9d9' },
  { shift: '0.12em', color: '#d1d1d1' },
  { shift: '0.08em', color: '#c9c9c9' },
  { shift: '0.04em', color: '#bfbfbf' },
]

const PRINCIPLES = [
  {
    index: '01',
    title: 'Dialogue',
    body: 'Le chat reste le centre. Chaque réponse s’appuie sur ce qui a déjà été dit.',
  },
  {
    index: '02',
    title: 'Image',
    body: 'La génération ne vit pas à côté. Elle prolonge la phrase, dans le même fil.',
  },
  {
    index: '03',
    title: 'Mouvement',
    body: 'Le clip court prend la suite de l’image. Trois gestes, un seul atelier.',
  },
]

const SHOWCASE = [
  {
    src: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80',
    alt: 'Intérieur aux lignes nettes, béton clair et bois',
    index: '01',
    label: 'Espace',
    wrap: 'lg:col-span-8',
    frame: 'h-[420px] rounded-sm lg:h-[500px]',
    delay: '0ms',
  },
  {
    src: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80',
    alt: 'Portrait en lumière douce',
    index: '02',
    label: 'Regard',
    wrap: 'lg:col-span-4',
    frame: 'h-[500px] rounded-full',
    delay: '90ms',
    veil: 'Voir',
  },
  {
    src: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=1200&q=80',
    alt: 'Surface colorée, aplats et matière',
    index: '03',
    label: 'Matière',
    wrap: 'lg:col-span-5',
    frame: 'aspect-square rounded-full',
    delay: '180ms',
  },
  {
    src: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=1800&q=80',
    alt: 'Façade blanche et grille de fenêtres',
    index: '04',
    label: 'Plan',
    wrap: 'lg:col-span-7 lg:self-end',
    frame: 'h-[240px] lg:h-[300px]',
    delay: '270ms',
  },
]

const SERVICES = [
  {
    index: '01',
    title: 'Conversation',
    body: 'Un fil qui garde le contexte. Vous précisez, le modèle répond, rien ne se disperse.',
    cta: 'Ouvrir',
    Mark: MarkDialogue,
  },
  {
    index: '02',
    title: 'Image',
    body: 'Décrire une intention et la voir apparaître, au même endroit que la conversation.',
    cta: 'Composer',
    Mark: MarkImage,
  },
  {
    index: '03',
    title: 'Vidéo',
    body: 'Prolonger l’image en clip court, sans quitter l’atelier.',
    cta: 'Monter',
    Mark: MarkMotion,
  },
]

export function LandingPage() {
  const { user } = useAuth()
  const start = user ? '/app' : '/register'
  const rootRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const nodes = root.querySelectorAll('[data-reveal]')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      nodes.forEach((node) => node.classList.add('is-visible'))
      return undefined
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          io.unobserve(entry.target)
        })
      },
      { root, threshold: 0.18 },
    )
    nodes.forEach((node) => io.observe(node))
    return () => io.disconnect()
  }, [])

  return (
    <div ref={rootRef} className="swiss">
      <SiteHeader />

      <main>
        <section id="produit" className="swiss-hero">
          <p className="swiss-kicker">001 — Studio</p>
          <h1 className="swiss-display swiss-echo mt-[0.28em] text-[#111111]">
            <EchoStack>MYAILAB</EchoStack>
          </h1>
          <p className="swiss-deck">
            Parler, composer une image, monter un clip. Le même fil, trois gestes.
          </p>
          <Link to={start} className="swiss-cta mt-10">
            {user ? 'Ouvrir l’atelier' : 'Entrer'}
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <p className="swiss-meta left-6 sm:left-12">Chat · Image · Vidéo</p>
          <p className="swiss-meta right-6 sm:right-12">Bêta 2026</p>
        </section>

        <section id="approche" className="px-5 py-8 sm:px-8 lg:px-12">
          <div className="swiss-rule" aria-hidden="true" />
          <div className="mx-auto max-w-4xl pt-16 text-center lg:pt-20">
            <h2 className="swiss-display swiss-quote text-[#111111]">
              Un atelier. Trois gestes.
              <br />
              La <em className="swiss-serif">forme</em> vous appartient.
            </h2>
          </div>
          <div className="mx-auto mt-20 grid max-w-[1200px] grid-cols-1 gap-8 md:mt-28 md:grid-cols-3">
            {PRINCIPLES.map((item) => (
              <article key={item.index}>
                <p className="swiss-kicker">{item.index}</p>
                <h3 className="swiss-display swiss-h3 mt-5">{item.title}</h3>
                <p className="swiss-copy mt-4">{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="atelier" className="px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
          <div className="mx-auto max-w-[1400px]">
            <p className="swiss-kicker">002 — Atelier</p>
            <h2 className="swiss-display swiss-h3 mt-5 text-[clamp(2.5rem,4vw,3.5rem)]">
              Matière, cadre, plan.
            </h2>
            <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {SHOWCASE.map((item) => (
                <figure key={item.index} className={item.wrap}>
                  <div className={`swiss-frame group ${item.frame}`} data-reveal>
                    <div className="swiss-reveal" style={{ animationDelay: item.delay }}>
                      <img className="swiss-shot" src={item.src} alt={item.alt} />
                    </div>
                    {item.veil ? (
                      <div className="swiss-veil" aria-hidden="true">
                        <div className="swiss-veil-mark">{item.veil}</div>
                      </div>
                    ) : null}
                  </div>
                  <figcaption className="swiss-caption">
                    {item.index} — {item.label}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="services" className="px-5 pb-28 sm:px-8 lg:px-12 lg:pb-36">
          <div className="mx-auto max-w-[1400px]">
            <p className="swiss-kicker">003 — Services</p>
            <h2 className="swiss-display mt-5 text-[clamp(2.5rem,4vw,3.5rem)] text-[#111111]">
              Trois outils. Un fil.
            </h2>
            <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-3">
              {SERVICES.map((item) => (
                <article key={item.index} className="swiss-card group">
                  <div className="swiss-mark">
                    <item.Mark />
                  </div>
                  <div>
                    <p className="swiss-kicker">{item.index}</p>
                    <h3 className="swiss-display swiss-h3 mt-4">{item.title}</h3>
                    <p className="swiss-copy mt-4">{item.body}</p>
                  </div>
                  <Link to={start} className="swiss-cta">
                    {item.cta}
                    <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="swiss-footer">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-14 px-5 py-16 sm:px-8 md:grid-cols-2 lg:grid-cols-4 lg:px-12 lg:py-20">
          <div>
            <p className="swiss-display text-[32px] text-[#f6f6f6]">MyAILab</p>
            <p className="mt-5 max-w-xs text-[15px] leading-relaxed font-normal">
              Un atelier pour parler, composer une image et monter un clip court. Bêta ouverte.
            </p>
          </div>
          <div>
            <p className="swiss-kicker">Navigation</p>
            <ul className="mt-6 space-y-3 text-[15px]">
              {NAV.map((item) => (
                <li key={item.href}>
                  <a href={item.href}>{item.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="swiss-kicker">Maison</p>
            <ul className="mt-6 space-y-3 text-[15px]">
              <li>
                <Link to="/login">Connexion</Link>
              </li>
              <li>
                <Link to="/register">Créer un compte</Link>
              </li>
              <li>
                <Link to={start}>L’atelier</Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="swiss-kicker">Contact</p>
            <ul className="mt-6 space-y-4 text-[15px]">
              <li>
                <Link to={start} className="inline-flex items-center gap-3">
                  <Mail size={16} strokeWidth={1.25} aria-hidden="true" />
                  Demander l’accès
                </Link>
              </li>
              <li className="inline-flex items-center gap-3">
                <ArrowUpRight size={16} strokeWidth={1.25} aria-hidden="true" />
                Bêta ouverte
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto flex max-w-[1400px] items-center justify-between border-t border-white/5 px-5 py-6 text-[12px] tracking-[0.16em] uppercase sm:px-8 lg:px-12">
          <span>MyAILab</span>
          <span>2026</span>
        </div>
      </footer>
    </div>
  )
}

function EchoStack({ children }) {
  return (
    <>
      {ECHOES.map((layer) => (
        <span
          key={layer.shift}
          aria-hidden="true"
          className="swiss-echo-bg"
          style={{ top: `-${layer.shift}`, left: `-${layer.shift}`, color: layer.color }}
        >
          {children}
        </span>
      ))}
      <span className="relative">{children}</span>
    </>
  )
}

function MarkDialogue() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1.25" y="1.25" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <rect x="12.75" y="1.25" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <rect x="1.25" y="12.75" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <rect x="12.75" y="12.75" width="8" height="8" fill="none" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  )
}

function MarkImage() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="8.25" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <circle cx="11" cy="11" r="1.7" fill="currentColor" />
    </svg>
  )
}

function MarkMotion() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1" y="7" width="2" height="8" fill="currentColor" />
      <rect x="7" y="3" width="2" height="16" fill="currentColor" />
      <rect x="13" y="8" width="2" height="6" fill="currentColor" />
      <rect x="19" y="5" width="2" height="12" fill="currentColor" />
    </svg>
  )
}
