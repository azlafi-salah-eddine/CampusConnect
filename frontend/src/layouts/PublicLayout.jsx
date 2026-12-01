import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import Icon from '../components/Icons'
import useAuth from '../hooks/useAuth'
import { dashboardPath } from '../utils/constants'
import '../styles/public.css'

const navigation = [
  { section: 'accueil', label: 'Accueil' },
  { section: 'clubs', label: 'Découvrir les clubs', path: '/clubs' },
  { section: 'evenements', label: 'Événements', path: '/evenements' },
  { section: 'a-propos', label: 'À propos' },
]

const socialLinks = [
  ['Instagram', import.meta.env.VITE_EDULINK_INSTAGRAM_URL, 'camera'],
  ['LinkedIn', import.meta.env.VITE_EDULINK_LINKEDIN_URL, 'briefcase'],
].filter(([, url]) => typeof url === 'string' && /^https:\/\/[^\s]+$/i.test(url))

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
  return <footer className="public-footer">
    <div className="public-wrap">
      <div className="public-footer__grid">
        <div className="public-footer__brand"><Brand footer /><p>La plateforme universitaire de gestion de la vie associative.</p></div>
        <nav aria-label="Navigation de pied de page"><h2>Navigation</h2><NavLinks /></nav>
        <nav aria-label="Liens utiles"><h2>Liens utiles</h2><Link to="/login">Se connecter</Link><Link to="/register">Créer un compte</Link></nav>
        {socialLinks.length > 0 && <div><h2>Suivez-nous</h2><div className="public-footer__social">
          {socialLinks.map(([label, url, icon]) => <a key={label} href={url} aria-label={label} title={label}><Icon name={icon} size={19} /></a>)}
        </div></div>}
      </div>
      <div className="public-footer__bottom">
        <p>© 2026 EduLink. Tous droits réservés.</p>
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
