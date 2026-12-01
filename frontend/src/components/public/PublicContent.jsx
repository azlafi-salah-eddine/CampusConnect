import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../Icons'
import { formatDate, pluralize } from '../../utils/format'
import { eventStatus } from '../../utils/publicCatalog'

export function SectionHeading({ index, eyebrow, title, description, action, id, centered = false }) {
  return <div className={'public-heading' + (centered ? ' public-heading--center' : '')}>
    <div>
      <p className="public-eyebrow"><span aria-hidden="true">{index}</span>{eyebrow}</p>
      <h2 id={id}>{title}</h2>
      {description && <p className="public-lede">{description}</p>}
    </div>
    {action && <Link to={action.to} className="public-text-link">{action.label}<Icon name="chevronRight" size={19} /></Link>}
  </div>
}

export function ContentState({ loading, error, retry, empty, title, description, icon, count = 1, grid = '' }) {
  if (loading) return <div className={grid} role="status">
    <span className="sr-only">Chargement en cours…</span>
    {Array.from({ length: count }, (_, index) => <div key={index} className="public-skeleton" aria-hidden="true">
      <i /><i /><i />
    </div>)}
  </div>

  if (!error && !empty) return null
  return <div className="public-state" role={error ? 'alert' : 'status'}>
    <span className="public-icon tone-blue"><Icon name={error ? 'alert' : icon} size={24} /></span>
    <p className="public-state__title">{error ? 'Le contenu est temporairement indisponible' : title}</p>
    <p>{error ? 'Réessayez dans un instant pour charger les données du campus.' : description}</p>
    {error && <button type="button" className="public-button public-button--outline" onClick={() => retry()}><Icon name="refresh" size={16} /> Réessayer</button>}
  </div>
}

export function ClubLogo({ club, eager = false }) {
  const [failed, setFailed] = useState(false)
  return <div className="public-club-logo">
    {club.logo_url && !failed ? <img src={club.logo_url} alt={'Logo de ' + club.nom}
      width="64" height="64" loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} />
      : <Icon name="clubs" size={29} />}
  </div>
}

export function ClubCard({ club, index = 0 }) {
  const tones = ['blue', 'cyan', 'coral', 'blue']
  return <article className={'public-club-card tone-' + tones[index % tones.length]}>
    <div className="public-club-card__head"><ClubLogo club={club} /><Icon name="clubs" size={18} /></div>
    <div className="public-club-card__copy">
      {club.categorie && <p className="public-tag">{club.categorie}</p>}
      <h3>{club.nom}</h3>
      <p className="public-club-card__description">{club.description || 'La présentation de ce club sera disponible prochainement.'}</p>
    </div>
    <div className="public-club-card__foot">
      {club.membres_count != null && <span><Icon name="user" size={16} />{pluralize(club.membres_count, 'membre')}</span>}
      <Link to={'/clubs/' + club.id_club} className="public-text-link" aria-label={'Voir détails : ' + club.nom}>
        Voir détails <Icon name="chevronRight" size={17} />
      </Link>
    </div>
  </article>
}

const eventDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const campusDate = (value) => value ? new Date(value + 'T12:00:00') : null

export function EventFacts({ event }) {
  const date = campusDate(event.date_debut)
  return <ul className="public-event-facts">
    {date && <li><Icon name="calendar" size={16} /><time dateTime={event.date_debut}>{formatDate(date)}</time>
      {event.heure_debut && <><span aria-hidden="true">·</span><time dateTime={event.heure_debut}>{event.heure_debut}</time></>}
    </li>}
    {event.lieu && <li><Icon name="mapPin" size={16} />{event.lieu}</li>}
  </ul>
}

export function EventVisual({ event, index = 0 }) {
  const date = campusDate(event.date_debut)
  const [failed, setFailed] = useState(false)
  const parts = date ? Object.fromEntries(eventDate.formatToParts(date).map(({ type, value }) => [type, value])) : {}
  return <div className={'public-event-visual tone-' + ['blue', 'coral', 'cyan'][index % 3]} aria-hidden="true">
    {event.image_url && !failed ? <img src={event.image_url} alt="" loading="lazy" onError={() => setFailed(true)} />
      : <div className="public-event-date">
        <Icon name="calendar" size={19} />
        {date && <><strong>{parts.day}</strong><span>{parts.month}</span></>}
      </div>}
  </div>
}

export function EventCard({ event, index }) {
  return <article className="public-event-card">
    <EventVisual event={event} index={index} />
    <div className="public-event-card__copy">
      <p className="public-tag">Événement</p>
      <h3>{event.titre}</h3>
      <p className="public-event-card__club">{event.club?.nom || 'Événement universitaire'}</p>
      <EventFacts event={event} />
      <p className={'public-status public-status--' + event.inscriptions_statut}>{eventStatus[event.inscriptions_statut] || 'Publié'}</p>
      <Link to={'/evenements/' + event.id_evenement} className="public-text-link" aria-label={'Voir détails : ' + event.titre}>
        Voir détails <Icon name="chevronRight" size={17} />
      </Link>
    </div>
  </article>
}
