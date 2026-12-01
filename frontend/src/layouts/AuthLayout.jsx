import { Link } from 'react-router-dom'
import Icon from '../components/Icons'
import Logo from '../components/Logo'

const FEATURES = [
  {
    icon: 'clubs',
    tone: 'blue',
    title: 'Une vie associative connectée',
    text: 'Découvrez les clubs de votre campus et rejoignez ceux qui vous ressemblent.',
  },
  {
    icon: 'adhesions',
    tone: 'cyan',
    title: 'Des demandes suivies en temps réel',
    text: 'Suivez chaque demande d’adhésion et son statut, sans relance ni papier.',
  },
  {
    icon: 'shield',
    tone: 'coral',
    title: 'Un espace pour chaque rôle',
    text: 'Étudiants, organisateurs et administrateurs disposent d’outils dédiés.',
  },
]

export default function AuthLayout({ children, wide = false, variant = 'split', colorLogo = false }) {
  if (variant === 'centered') {
    return (
      <div className="auth-centered">
        <div className="auth-centered__glow auth-centered__glow--one" aria-hidden="true" />
        <div className="auth-centered__glow auth-centered__glow--two" aria-hidden="true" />

        <main className="auth-centered__main">
          <div className={`auth-centered__brand ${colorLogo ? 'auth-centered__brand--color' : ''}`.trim()}>
            {colorLogo ? (
              <Link to="/login" className="auth-centered__color-logo" aria-label="EduLink connexion">
                <img src="/images/edulink-log02.png" alt="EduLink" />
              </Link>
            ) : (
              <Logo size="md" to="/login" ariaLabel="EduLink — connexion" />
            )}
          </div>

          <div className={`auth-panel ${wide ? 'auth-panel--wide' : ''}`.trim()}>{children}</div>

          <p className="auth-centered__footer">
            <span className="sidebar__dot" aria-hidden="true" />
            EduLink · Plateforme universitaire
          </p>
        </main>
      </div>
    )
  }

  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <div className="auth-brand__logo">
          <Logo size="lg" to="/login" ariaLabel="EduLink — connexion" />
        </div>

        <div className="auth-brand__content">
          <h1 className="auth-brand__title">
            La vie universitaire,
            <br />
            <span>simplement connectée.</span>
          </h1>
          <p className="auth-brand__text">
            EduLink réunit les clubs, les étudiants et l’administration dans une plateforme claire,
            pensée pour votre campus.
          </p>

          <ul className="auth-features">
            {FEATURES.map((feature) => (
              <li className="auth-feature" key={feature.title}>
                <span className={`auth-feature__icon tone-${feature.tone}`} aria-hidden="true">
                  <Icon name={feature.icon} size={18} />
                </span>
                <div>
                  <p className="auth-feature__title">{feature.title}</p>
                  <p className="auth-feature__text">{feature.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="auth-brand__footer">
          <span className="sidebar__dot" aria-hidden="true" />
          EduLink — Plateforme universitaire
        </p>
      </aside>

      <main className="auth-main">
        <div className={`auth-card ${wide ? 'auth-card--wide' : ''}`.trim()}>{children}</div>
      </main>
    </div>
  )
}
