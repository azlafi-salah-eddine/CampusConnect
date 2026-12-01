import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { getPageMeta, ROLE_LABELS } from '../utils/constants'
import Avatar from './Avatar'
import Icon from './Icons'
import NotificationCenter from './NotificationCenter'

export default function Navbar({ onMenu }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState('')
  const meta = getPageMeta(pathname)

  const handleLogout = async () => {
    setBusy(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <header className="navbar">
      <div className="navbar__left">
        <button
          type="button"
          className="navbar__icon-button navbar__menu"
          onClick={onMenu}
          aria-label="Ouvrir le menu de navigation"
        >
          <Icon name="menu" size={18} />
        </button>

        <div className="navbar__titles">
          <p className="navbar__title">{meta.title}</p>
          {meta.subtitle ? <p className="navbar__subtitle">{meta.subtitle}</p> : null}
        </div>
      </div>

      {pathname.startsWith('/dashboard') ? (
        <form
          className="navbar__search"
          role="search"
          aria-label="Rechercher parmi les clubs"
          onSubmit={(event) => {
            event.preventDefault()
            navigate(query.trim() ? `/clubs?q=${encodeURIComponent(query.trim())}` : '/clubs')
          }}
        >
          <Icon name="search" size={16} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un club…"
            aria-label="Rechercher un club depuis le tableau de bord"
          />
          <button type="submit" aria-label="Lancer la recherche"><Icon name="chevronRight" size={16} /></button>
        </form>
      ) : null}

      <div className="navbar__right">
        <NotificationCenter />
        <span className="navbar__divider" aria-hidden="true" />
        <Link to="/profile" className="navbar__user" title={user?.email}>
          <Avatar user={user} size="sm" />
          <div className="navbar__user-text">
            <span className="navbar__user-name">{user?.nom_complet}</span>
            <span className="navbar__user-role">{ROLE_LABELS[user?.role]}</span>
          </div>
        </Link>

        <span className="navbar__divider" aria-hidden="true" />

        <button
          type="button"
          className="navbar__icon-button"
          onClick={handleLogout}
          disabled={busy}
          title="Se déconnecter"
          aria-label="Se déconnecter"
        >
          <Icon name="logout" size={17} />
        </button>
      </div>
    </header>
  )
}
