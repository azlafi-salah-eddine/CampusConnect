import { eventStatus } from '../../utils/publicCatalog'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import EmptyState from '../../components/EmptyState'
import EventImages from '../../components/EventImages'
import Icon from '../../components/Icons'
import ListToolbar from '../../components/ListToolbar'
import LoadingSpinner from '../../components/LoadingSpinner'
import OperationBadge from '../../components/OperationBadge'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useApiList from '../../hooks/useApiList'
import useToast from '../../hooks/useToast'
import { EVENT_STATUSES } from '../../utils/operations'
import { formatDate } from '../../utils/format'
import EventEditor from './EventEditor'

export default function EventsPage() {
  const list = useApiList('/api/events')
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  return (
    <div className="stack">
      <PageHeader eyebrow="Vie du campus" title="Événements" subtitle="Découvrez les événements et gérez ceux dont vous êtes responsable."
        actions={list.extra.permissions?.creer ? <Button icon="plus" onClick={() => setEditing({})}>Créer un événement</Button> : null} />
      {list.error ? <Alert variant="error" title="Chargement impossible">{list.error}</Alert> : null}
      <Card>
        <ListToolbar list={list} placeholder="Rechercher un événement…" statuses={EVENT_STATUSES}>
          <label className="checkbox"><input type="checkbox" checked={Boolean(list.filters.mine)} onChange={(e) => list.filter('mine', e.target.checked ? 1 : 0)} />Mes événements gérés</label>
        </ListToolbar>
        <div className="card__body">
          {list.loading ? <LoadingSpinner /> : !list.rows.length ? <EmptyState icon="calendar" title="Aucun événement" description="Modifiez les filtres ou revenez prochainement." /> : (
            <div className="event-grid">
              {list.rows.map((event) => (
                <article className="event-card" key={event.id_evenement}>
                  <EventImages event={event} compact />
                  <div className="event-card__top">
                    <span className="event-card__icon"><Icon name="calendar" size={24} /></span>
                    <OperationBadge status={event.statut} />
                  </div>
                  <div>
                    {event.club?.nom ? <p className="event-card__club">{event.club.nom}</p> : null}
                    <p className="event-creator">Créé par {event.createur?.nom_complet || 'un membre du campus'} · {event.createur?.role_libelle || 'Créateur'}</p>
                    <h2 className="event-card__title"><Link to={'/evenements/' + event.id_evenement}>{event.titre}</Link></h2>
                    <p className="event-card__description">{event.description || 'Les détails seront présentés lors de l’événement.'}</p>
                  </div>
                  <div className="event-card__meta">
                    <span><Icon name="calendar" size={15} />{formatDate(event.date_debut)} · {event.heure_debut}</span>
                    <span><Icon name="building" size={15} />{event.lieu}</span>
                    <span>{eventStatus[event.inscriptions_statut]}</span>
                  </div>
                  <div className="event-card__footer">
                    <Link className="btn btn--primary btn--sm" to={'/evenements/' + event.id_evenement}>Voir l’événement</Link>
                    {event.permissions.gerer ? <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(event)}>Modifier</Button> : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
        <Pagination {...list} label="événements" />
      </Card>
      {editing ? <EventEditor event={editing.id_evenement ? editing : null} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); toast.success('Événement enregistré'); await list.refresh() }} /> : null}
    </div>
  )
}
