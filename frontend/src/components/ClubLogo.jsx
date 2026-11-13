import Icon from './Icons'

/**
 * Logo d'un club avec repli élégant sur une icône EduLink
 * lorsque le club n'a pas encore de logo.
 */
export default function ClubLogo({ club, size = 'md', className = '' }) {
  const classes = ['club-logo', `club-logo--${size}`, className].filter(Boolean).join(' ')
  const name = club?.nom || 'ce club'

  if (club?.logo_url) {
    return (
      <span className={classes}>
        <img src={club.logo_url} alt={`Logo de ${name}`} loading="lazy" />
      </span>
    )
  }

  return (
    <span className={`${classes} club-logo--placeholder`} aria-hidden="true">
      <Icon name="graduation" size={size === 'lg' ? 26 : size === 'sm' ? 17 : 22} />
    </span>
  )
}
