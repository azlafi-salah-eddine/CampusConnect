import { Link } from 'react-router-dom'

export default function Logo({ size = 'md', to = '/', ariaLabel = 'EduLink — accueil' }) {
  const image = (
    <img src="/images/edulink-logo.png" alt="EduLink" className={`logo__image logo__image--${size}`} />
  )

  if (!to) {
    return <span className={`logo logo--${size}`}>{image}</span>
  }

  return (
    <Link to={to} className={`logo logo--${size}`} aria-label={ariaLabel}>
      {image}
    </Link>
  )
}
