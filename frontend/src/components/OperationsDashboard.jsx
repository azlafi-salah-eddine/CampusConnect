import { Link } from 'react-router-dom'
import Card from './Card'
import EmptyState from './EmptyState'
import OperationBadge from './OperationBadge'
import StatCard from './StatCard'
import { formatDate, formatDateTime } from '../utils/format'

export default function OperationsDashboard({ data, role }) {
  if (!data) return null
  const stats = data.stats
  const cards = role === 'administrateur' ? [
    ['calendar', 'Événements', stats.evenements, 'blue'],
    ['checkCircle', 'Événements publiés', stats.evenements_publies, 'cyan'],
    ['xCircle', 'Événements annulés', stats.evenements_annules, 'coral'],
    ['clubs', 'Inscriptions confirmées', stats.inscriptions, 'blue'],
    ['briefcase', 'Matériels au catalogue', stats.materiels, 'navy'],
    ['adhesions', 'Réservations actives', stats.reservations, 'cyan'],
    ['clock', 'Demandes de réservation en attente', stats.demandes_reservation_en_attente, 'coral'],
  ] : role === 'organisateur' ? [
    ['calendar', 'Mes événements', stats.evenements, 'blue'],
    ['clubs', 'Participants confirmés', stats.inscriptions, 'cyan'],
    ['clock', 'Présences à confirmer', stats.presences_en_attente, 'coral'],
    ['checkCircle', 'Présences enregistrées', stats.presences, 'cyan'],
    ['briefcase', 'Mes réservations actives', stats.reservations, 'navy'],
    ['clock', 'Demandes de réservation en attente', stats.demandes_reservation_en_attente, 'coral'],
    ['mail', 'Messages non lus', stats.messages_non_lus, 'coral'],
  ] : [
    ['calendar', 'Événements publiés', stats.evenements_publies, 'blue'],
    ['adhesions', 'Mes inscriptions actives', stats.inscriptions, 'cyan'],
    ['checkCircle', 'Mes présences', stats.presences, 'cyan'],
    ['briefcase', 'Mes réservations actives', stats.reservations, 'navy'],
    ['clock', 'Mes demandes en attente', stats.demandes_reservation_en_attente, 'coral'],
    ['bell', 'Notifications non lues', stats.notifications_non_lues, 'coral'],
    ['mail', 'Messages non lus', stats.messages_non_lus, 'blue'],
  ]
  return <section className="stack operations-dashboard" aria-label="Activités et opérations">
    <div className="section-title"><h2>Activités et opérations</h2><Link to="/evenements">Voir les événements</Link></div>
    <div className="operations-stats">{cards.map(([icon, label, value, tone]) => <StatCard key={label} icon={icon} label={label} value={value} tone={tone} />)}</div>
    <div className="operations-overview">
      <Card><div className="card__header"><div><h2 className="card__title">Événements à venir</h2><p className="card__subtitle">{role === 'organisateur' ? 'Vos événements publiés' : 'Prochains rendez-vous du campus'}</p></div><Link to="/evenements">Tout voir</Link></div>
        <div className="card__body">{data.evenements.length ? <div className="club-mini-list">{data.evenements.map((event) => <Link className="club-mini" key={event.id_evenement} to={'/evenements/' + event.id_evenement}>
          <div className="club-mini__body"><p className="club-mini__name">{event.titre}</p><p className="club-mini__meta">{formatDate(event.date_debut)} · {event.heure_debut} · {event.lieu}</p></div><OperationBadge status={event.statut} />
        </Link>)}</div> : <EmptyState icon="calendar" title="Aucun événement à venir" description="Les événements publiés apparaîtront ici." />}</div>
      </Card>
      <Card><div className="card__header"><div><h2 className="card__title">Notifications récentes</h2><p className="card__subtitle">{stats.notifications_non_lues} non lue(s)</p></div><Link to="/notifications">Tout voir</Link></div>
        <div className="card__body">{data.notifications.length ? <div className="activity-list">{data.notifications.map((item) => <article className="activity-item" key={item.id_notification}><div className="activity-item__body"><p className="activity-item__title">{item.titre}</p><p className="activity-item__meta">{item.contenu}</p><p className="activity-item__meta">{formatDateTime(item.date_creation)}</p></div></article>)}</div> : <EmptyState icon="bell" title="Aucune notification" />}</div>
      </Card>
      {role === 'etudiant' ? <Card><div className="card__header"><h2 className="card__title">Mes inscriptions récentes</h2><Link to="/inscriptions">Tout voir</Link></div>
        <div className="card__body">{data.inscriptions.length ? <div className="club-mini-list">{data.inscriptions.map((item) => <Link className="club-mini" key={item.id_inscription} to={'/evenements/' + item.id_evenement}><div className="club-mini__body"><p className="club-mini__name">{item.evenement?.titre}</p><p className="club-mini__meta">{formatDateTime(item.date_inscription)}</p></div><OperationBadge status={item.statut_presence} /></Link>)}</div> : <EmptyState icon="adhesions" title="Aucune inscription" />}</div>
      </Card> : null}
      <Card><div className="card__header"><h2 className="card__title">Réservations récentes</h2><Link to="/reservations">Tout voir</Link></div>
        <div className="card__body">{data.reservations.length ? <div className="club-mini-list">{data.reservations.map((item) => <Link className="club-mini" key={item.id_reservation} to="/reservations"><div className="club-mini__body"><p className="club-mini__name">{item.materiel?.nom}</p><p className="club-mini__meta">{item.quantite} unité(s) · {formatDateTime(item.date_debut)}</p></div><OperationBadge status={item.statut} /></Link>)}</div> : <EmptyState icon="briefcase" title="Aucune réservation" />}</div>
      </Card>
      {role === 'administrateur' ? <Card><div className="card__header"><h2 className="card__title">Activité récente</h2></div><div className="card__body">
        {data.activites.length ? <div className="activity-list">{data.activites.map((item) => <article key={item.id_historique} className="activity-item"><div className="activity-item__body"><p className="activity-item__title">{item.description}</p><p className="activity-item__meta">{formatDateTime(item.date_activite)}</p></div></article>)}</div> : <EmptyState icon="clock" title="Aucune activité récente" />}
      </div></Card> : null}
    </div>
  </section>
}
