import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import '../pages/LandingPage.css'

const NAV = [
  { href: '#produit', label: 'Produit' },
  { href: '#approche', label: 'Approche' },
  { href: '#atelier', label: 'Atelier' },
  { href: '#services', label: 'Services' },
]

export function SiteHeader() {
  const { user } = useAuth()
  const { pathname } = useLocation()

  return (
    <header className="swiss-header">
      <Link to="/" className="swiss-display swiss-word">
        MyAILab
      </Link>
      <nav className="swiss-nav" aria-label="Sections">
        {NAV.map((item) => (
          <a key={item.href} href={pathname === '/' ? item.href : `/${item.href}`}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className="swiss-actions">
        {user ? (
          <Link to="/app" className="swiss-pill swiss-pill-solid">
            Ouvrir l’atelier
          </Link>
        ) : (
          <>
            <Link to="/login" className="swiss-pill">
              Connexion
            </Link>
            <Link to="/register" className="swiss-pill swiss-pill-solid">
              Créer un compte
            </Link>
          </>
        )}
      </div>
    </header>
  )
}
