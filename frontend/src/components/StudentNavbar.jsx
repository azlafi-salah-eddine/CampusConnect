import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import useNotifications from '../hooks/useNotifications'
import Avatar from './Avatar'
import Icon from './Icons'

const mainLinks = [
  ['Accueil', '/dashboard/etudiant'], ['Clubs', '/clubs'], ['Événements', '/evenements'],
]
const personalLinks = [
  { label: 'Messagerie', to: '/messages', icon: 'mail', counter: 'messagesUnread' },
  { label: 'Historique', to: '/participations', icon: 'clock' },
  { label: 'Notifications', to: '/notifications', icon: 'bell', counter: 'unread' },
]
const activityLinks = [
  { label: 'Mes adhésions', to: '/adhesions', icon: 'adhesions' },
  { label: 'Mes inscriptions', to: '/inscriptions', icon: 'calendar' },
]

export default function StudentNavbar() {
  const { user, logout } = useAuth()
  const notifications = useNotifications()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuAt, setMenuAt] = useState(null)
  const [profileAt, setProfileAt] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const profile = useRef(null)
  const profileButton = useRef(null)
  const menuButton = useRef(null)
  const menuOpen = menuAt === location.key
  const profileOpen = profileAt === location.key
  const unread = notifications.unread + notifications.messagesUnread
  const personalActive = ['/profile', ...personalLinks.map((item) => item.to), ...activityLinks.map((item) => item.to)].includes(location.pathname)

  useEffect(() => {
    const closeOutside = (event) => {
      if (!profile.current?.contains(event.target)) setProfileAt(null)
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

  const closeMenus = () => { setMenuAt(null); setProfileAt(null) }
  const signOut = async () => {
    setBusy(true); setError('')
    try { await logout(); navigate('/login', { replace: true }) }
    catch (err) { setError(err.message || 'La déconnexion a échoué. Réessayez.') }
    finally { setBusy(false) }
  }
  const badge = (count) => count > 0 && <span className="student-nav__badge" aria-label={`${count} non lus`}>{count > 99 ? '99+' : count}</span>

  return <header className="student-nav" onKeyDown={(event) => {
    if (event.key !== 'Escape') return
    if (profileOpen) profileButton.current?.focus()
    else if (menuOpen) menuButton.current?.focus()
    closeMenus()
  }}>
    <div className="student-nav__bar">
      <Link to="/dashboard/etudiant" className="student-nav__brand" aria-label="EduLink — accueil étudiant" onClick={closeMenus}>
        <img src="/images/edulink-logo2.png" width="473" height="147" alt="EduLink" />
      </Link>
      <nav className={'student-nav__links' + (menuOpen ? ' is-open' : '')} id="student-main-menu" aria-label="Navigation étudiante">
        {mainLinks.map(([label, to]) => <NavLink key={to} to={to} end={to === '/dashboard/etudiant'} onClick={closeMenus}>{label}</NavLink>)}
      </nav>
      <div className="student-nav__actions">
        <div className="student-nav__profile" ref={profile}>
          <button type="button" ref={profileButton} className={'student-nav__account' + (personalActive ? ' is-active' : '')}
            aria-label="Menu personnel" aria-expanded={profileOpen} aria-controls="student-profile-menu"
            onClick={() => { setProfileAt(profileOpen ? null : location.key); setMenuAt(null) }}>
            <span className="student-nav__avatar"><Avatar user={user} size="sm" />{badge(unread)}</span>
            <span className="student-nav__identity"><span>Mon espace</span><strong>{user?.prenom || 'Étudiant'}</strong></span>
            <Icon name="chevronDown" size={15} />
          </button>
          {profileOpen && <nav id="student-profile-menu" className="student-nav__dropdown" aria-label="Mon espace personnel">
            <div className="student-nav__welcome"><span>Espace étudiant</span><strong>{user?.nom_complet}</strong><small>{user?.email}</small></div>
            <NavLink to="/profile" onClick={closeMenus}><span className="student-nav__item-icon"><Icon name="profile" size={18} /></span><span>Mon profil</span><Icon name="chevronRight" size={15} /></NavLink>
            <p className="student-nav__section">Mon espace</p>
            {personalLinks.map((item) => <NavLink key={item.to} to={item.to} onClick={closeMenus}>
              <span className="student-nav__item-icon"><Icon name={item.icon} size={18} /></span><span>{item.label}</span>{badge(item.counter ? notifications[item.counter] : 0)}
            </NavLink>)}
            <p className="student-nav__section">Mes démarches</p>
            {activityLinks.map((item) => <NavLink key={item.to} to={item.to} onClick={closeMenus}>
              <span className="student-nav__item-icon"><Icon name={item.icon} size={18} /></span><span>{item.label}</span>
            </NavLink>)}
            <div className="student-nav__signout">
              {error && <p role="alert">{error}</p>}
              <button type="button" onClick={signOut} disabled={busy}><Icon name="logout" size={17} />{busy ? 'Déconnexion…' : 'Se déconnecter'}</button>
            </div>
          </nav>}
        </div>
        <button type="button" ref={menuButton} className="student-nav__toggle" aria-label={menuOpen ? 'Fermer la navigation' : 'Ouvrir la navigation'}
          aria-controls="student-main-menu" aria-expanded={menuOpen} onClick={() => { setMenuAt(menuOpen ? null : location.key); setProfileAt(null) }}><Icon name={menuOpen ? 'close' : 'menu'} size={22} /></button>
      </div>
    </div>
  </header>
}
