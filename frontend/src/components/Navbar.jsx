import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { getPageMeta } from '../utils/constants'
import Avatar from './Avatar'
import Icon from './Icons'

export default function Navbar({ onMenu }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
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

      <div className="navbar__right">
        <div className="navbar__user">
          <Avatar user={user} size="sm" />
          <div className="navbar__user-text">
            <span className="navbar__user-name">{user?.nom_complet}</span>
            <span className="navbar__user-role">{user?.email}</span>
          </div>
        </div>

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
