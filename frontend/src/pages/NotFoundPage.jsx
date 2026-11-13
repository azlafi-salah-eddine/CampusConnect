import { Link } from 'react-router-dom'
import Icon from '../components/Icons'
import Logo from '../components/Logo'

export default function NotFoundPage() {
  return (
    <div className="page-loader" style={{ background: 'var(--bg)' }}>
      <div className="text-center">
        <Logo size="lg" to="/" />
        <p className="page-header__eyebrow" style={{ marginTop: 26 }}>
          Erreur 404
        </p>
        <h1 className="page-header__title">Cette page n’existe pas</h1>
        <p className="page-header__subtitle" style={{ margin: '8px auto 22px' }}>
          Le lien est peut-être obsolète, ou la page a été déplacée.
        </p>
        <Link to="/" className="btn btn--primary">
          <Icon name="arrowLeft" size={16} />
          Retour à mon espace
        </Link>
      </div>
    </div>
  )
}
