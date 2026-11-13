import { initials } from '../utils/format'

export default function Avatar({ user, src, name, size = 'md', className = '' }) {
  const photo = src ?? user?.photo_profil
  const fullName = name ?? user?.nom_complet ?? ''
  const letters = user ? initials(user.prenom, user.nom) : initials(fullName.split(' ')[0], fullName.split(' ')[1])

  const classes = ['avatar', size !== 'md' ? `avatar--${size}` : '', className]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} title={fullName || undefined}>
      {photo ? <img src={photo} alt={fullName ? `Photo de ${fullName}` : 'Photo de profil'} /> : letters}
    </span>
  )
}
