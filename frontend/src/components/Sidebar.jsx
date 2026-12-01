import { NavLink, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { NAV_ITEMS, ROLE_LABELS, dashboardPath } from '../utils/constants'
import Avatar from './Avatar'
import Icon from './Icons'
import Logo from './Logo'
import useNotifications from '../hooks/useNotifications'

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const items = NAV_ITEMS[user?.role] || []
  const notifications = useNotifications()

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
          <p className="sidebar__section">Espace {ROLE_LABELS[user?.role]?.toLowerCase()}</p>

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
              {item.to === '/notifications' && notifications.unread > 0 ? <span className="sidebar-link__count">{notifications.unread > 99 ? '99+' : notifications.unread}</span> : null}
              {item.to === '/messages' && notifications.messagesUnread > 0 ? <span className="sidebar-link__count">{notifications.messagesUnread > 99 ? '99+' : notifications.messagesUnread}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__account">
            <Avatar user={user} size="sm" className="sidebar__avatar" />
            <div className="sidebar__account-info">
              <p className="sidebar__account-name" title={user?.nom_complet}>
                {user?.nom_complet}
              </p>
              <p className="sidebar__account-role">
                {ROLE_LABELS[user?.role]}
              </p>
            </div>
            <button
              type="button"
              className="sidebar__logout"
              onClick={handleLogout}
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <Icon name="logout" size={16} />
            </button>
          </div>

        </div>
      </aside>
    </>
  )
}
