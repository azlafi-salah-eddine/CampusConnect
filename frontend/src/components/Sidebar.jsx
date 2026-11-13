import { NavLink, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { NAV_ITEMS, ROLE_LABELS, dashboardPath } from '../utils/constants'
import Avatar from './Avatar'
import Icon from './Icons'
import Logo from './Logo'

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const items = NAV_ITEMS[user?.role] || []

  const handleLogout = async () => {
    try {
      await logout()
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <>
      {open ? (
        <div className="sidebar-overlay" onClick={onClose} aria-hidden="true" />
      ) : null}

      <aside className={`sidebar ${open ? 'is-open' : ''}`.trim()} aria-label="Navigation principale">
        <div className="sidebar__brand">
          <Logo size="sm" to={dashboardPath(user?.role)} ariaLabel="EduLink — tableau de bord" />
        </div>

        <nav className="sidebar__nav">
          <p className="sidebar__section">Navigation</p>

          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/clubs'}
              onClick={onClose}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'is-active' : ''}`.trim()
              }
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
            <Avatar user={user} size="sm" />
            <div style={{ minWidth: 0, flex: 1 }}>
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--navy)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user?.nom_complet}
              </p>
              <p style={{ fontSize: 11.5, color: 'var(--text-soft)' }}>
                {ROLE_LABELS[user?.role]}
              </p>
            </div>
            <button
              type="button"
              className="navbar__icon-button"
              onClick={handleLogout}
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <Icon name="logout" size={16} />
            </button>
          </div>

          <p className="sidebar__footnote" style={{ marginTop: 14 }}>
            <span className="sidebar__dot" aria-hidden="true" />
            EduLink · Sprint 1
          </p>
        </div>
      </aside>
    </>
  )
}
