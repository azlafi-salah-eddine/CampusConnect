import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import Icon from '../components/Icons'
import useAuth from '../hooks/useAuth'
import { dashboardPath } from '../utils/constants'
import { officialContacts } from '../utils/officialContacts'
import '../styles/public.css'

const navigation = [
  { section: 'accueil', label: 'Accueil' },
  { section: 'a-propos', label: 'La plateforme' },
  { section: 'clubs', label: 'Les clubs', path: '/clubs' },
  { section: 'evenements', label: 'Événements', path: '/evenements' },
]

const socialLinks = [
  ['Instagram', import.meta.env.VITE_EDULINK_INSTAGRAM_URL, 'camera'],
  ...officialContacts.map(({ label, url, icon }) => [label, url, icon]),
].filter(([, url]) => typeof url === 'string' && /^https:\/\/[^\s]+$/i.test(url))
const copyrightYear = new Date().getFullYear()

function Brand({ footer = false }) {
  return <Link to="/" className="public-brand" aria-label="EduLink, accueil">
    <img src={footer ? '/images/edulink-logo.png' : '/images/edulink-logo2.png'}
      width={footer ? 2170 : 473} height={footer ? 725 : 147} alt="EduLink" />
  </Link>
}

function NavLinks({ active, dismiss }) {
  return navigation.map(({ section, label }) => (
    <Link key={section} to={section === 'accueil' ? '/' : '/#' + section}
      aria-current={active === section ? 'location' : undefined} onClick={dismiss}>
      {label}
    </Link>
  ))
}

function AuthLinks() {
  const { user } = useAuth()
  return user ? <Link className="public-button public-button--primary" to={dashboardPath(user.role)}>
    Mon tableau de bord <Icon name="chevronRight" size={16} />
  </Link> : <>
    <Link className="public-button public-button--plain" to="/login">Se connecter</Link>
    <Link className="public-button public-button--coral" to="/register">Créer un compte <Icon name="chevronRight" size={16} /></Link>
  </>
}

function PublicNavbar() {
  const location = useLocation()
  const [openAt, setOpenAt] = useState(null)
  const [active, setActive] = useState('accueil')
  const menuButton = useRef(null)
  const open = openAt === location.key
  const dismiss = () => setOpenAt(null)
  const current = location.pathname === '/' ? active : navigation.find(({ path }) => path && location.pathname.startsWith(path))?.section

  useEffect(() => {
    if (location.pathname !== '/') return
    const updateActive = () => {
      const inView = [...navigation].reverse().find(({ section }) => {
        const target = document.getElementById(section)
        return target && target.getBoundingClientRect().top <= 145
      })
      setActive(inView?.section ?? 'accueil')
    }
    updateActive()
    window.addEventListener('scroll', updateActive, { passive: true })
    return () => window.removeEventListener('scroll', updateActive)
  }, [location.pathname])

  return <header className="public-header" onKeyDown={(event) => {
    if (event.key === 'Escape' && open) {
      dismiss()
      menuButton.current?.focus()
    }
  }}>
    <div className="public-wrap public-header__inner">
      <Brand />
      <nav className="public-header__nav" aria-label="Navigation principale"><NavLinks active={current} /></nav>
      <div className="public-header__auth"><AuthLinks /></div>
      <button type="button" className="public-menu-toggle" ref={menuButton}
        aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={open} aria-controls="public-mobile-nav"
        onClick={() => setOpenAt(open ? null : location.key)}>
        <Icon name={open ? 'close' : 'menu'} size={23} />
      </button>
    </div>
    <div className="public-mobile" id="public-mobile-nav" hidden={!open}>
      <div className="public-wrap">
        <nav aria-label="Navigation mobile"><NavLinks active={current} dismiss={dismiss} /></nav>
        <div className="public-mobile__auth"><AuthLinks /></div>
      </div>
    </div>
  </header>
}

function PublicFooter() {
  const { user } = useAuth()
  return <footer className="public-footer" id="contact" tabIndex={-1}>
    <div className="public-wrap">
      <div className="public-footer__grid">
        <div className="public-footer__brand"><Brand footer /><p>Les clubs, les événements et les échanges qui font vivre votre campus. Une plateforme pour trouver votre place et faire grandir vos projets.</p>
          <span className="public-footer__signature"><Icon name="graduation" size={18} />La vie universitaire, ensemble.</span>
        </div>
        <nav aria-label="Navigation de pied de page"><h2>Explorer EduLink</h2><NavLinks /></nav>
        <nav aria-label="Liens utiles"><h2>Votre espace</h2>
          {user ? <Link to={dashboardPath(user.role)}>Mon tableau de bord</Link> : <><Link to="/register">Créer un compte</Link><Link to="/login">Se connecter</Link></>}
          <Link to="/#comment-ca-marche">Comment ça marche</Link>
        </nav>
        {socialLinks.length > 0 && <div className="public-footer__contact"><h2>Restons en contact</h2><p>Retrouvez-nous sur nos pages officielles.</p><address className="public-footer__social">
          {socialLinks.map(([label, url, icon]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label + ' (nouvel onglet)'} title={label}>
            <span className="public-footer__social-icon"><Icon name={icon} size={18} /></span>{label}<Icon name="arrowUpRight" size={14} />
          </a>)}
        </address></div>}
      </div>
      <div className="public-footer__bottom">
        <p>© {copyrightYear} EduLink. Tous droits réservés.</p>
        <a href="#contenu-public">Retour en haut <span aria-hidden="true">↑</span></a>
      </div>
    </div>
  </footer>
}

export default function PublicLayout() {
  const { pathname, hash, key } = useLocation()
  const main = useRef(null)
  const previous = useRef(pathname)

  useEffect(() => {
    const changed = previous.current !== pathname
    previous.current = pathname
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      if (changed) main.current?.focus({ preventScroll: true })
      return
    }

    const target = () => document.getElementById(hash.slice(1))
    const scroll = () => {
      const section = target()
      if (!section) return false
      section.focus({ preventScroll: true })
      section.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
      return true
    }
    if (scroll()) return
    const observer = new MutationObserver(() => { if (scroll()) observer.disconnect() })
    if (main.current) observer.observe(main.current, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [pathname, hash, key])

  return <div className="public-shell">
    <a href="#contenu-public" className="public-skip">Aller au contenu</a>
    <PublicNavbar />
    <main ref={main} id="contenu-public" tabIndex={-1}><Outlet /></main>
    <PublicFooter />
  </div>
}
