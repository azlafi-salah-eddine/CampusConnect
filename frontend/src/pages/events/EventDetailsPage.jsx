import { eventStatus } from '../../utils/publicCatalog'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import EventImages from '../../components/EventImages'
import LoadingSpinner from '../../components/LoadingSpinner'
import OperationBadge from '../../components/OperationBadge'
import PageHeader from '../../components/PageHeader'
import useApiRecord from '../../hooks/useApiRecord'
import useToast from '../../hooks/useToast'
import api from '../../services/api'
import { notifyRefresh } from '../../utils/operations'
import { formatDate, formatDateTime } from '../../utils/format'
import EventEditor from './EventEditor'

export default function EventDetailsPage() {
  const { eventId } = useParams()
  const { data: event, loading, error, refresh } = useApiRecord('/api/events/' + eventId)
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [cancel, setCancel] = useState(false)
  const [busy, setBusy] = useState(false)
  const action = async (path, method = 'post') => {
    setBusy(true)
    try { await api[method](path); notifyRefresh(); toast.success('Action enregistrée'); setCancel(false); await refresh() }
    catch (err) { toast.error('Action impossible', err.message) }
    finally { setBusy(false) }
  }
  if (loading && !event) return <LoadingSpinner />
  if (error || !event) return <Alert variant="error" title="Événement indisponible">{error}</Alert>
  const registered = event.mon_inscription?.statut_inscription === 'confirmee'
  return (
    <div className="stack">
      <Link to="/evenements" className="btn btn--ghost btn--sm operations-back">← Tous les événements</Link>
      <PageHeader eyebrow={event.club?.nom || 'Vie du campus'} title={event.titre}
        actions={event.permissions.gerer ? <Button icon="edit" variant="secondary" onClick={() => setEditing(true)}>Modifier</Button> : null} />
      <Card>
        <EventImages event={event} />
        <div className="detail-hero">
          <div className="stack">
            <div className="row"><OperationBadge status={event.statut} />{event.mon_inscription ? <OperationBadge status={event.mon_inscription.statut_inscription} /> : null}</div>
            <p className="event-description">{event.description || 'Aucune description supplémentaire.'}</p>
          </div>
          <div className="row">
            {event.permissions.inscrire && !registered ? <Button icon="plus" disabled={busy} loading={busy} onClick={() => action('/api/events/' + eventId + '/registrations')}>M’inscrire</Button> : null}
            {registered && event.permissions.desinscrire ? <Button variant="danger" loading={busy} onClick={() => action('/api/registrations/' + event.mon_inscription.id_inscription + '/cancel')}>Annuler mon inscription</Button> : null}
            {event.permissions.participants ? <Link className="btn btn--primary" to={'/evenements/' + eventId + '/participants'}>Participants et présences</Link> : null}
            {event.permissions.gerer && !['annule', 'termine'].includes(event.statut) ? <Button variant="danger" onClick={() => setCancel(true)}>Annuler l’événement</Button> : null}
          </div>
        </div>
        <div className="detail-meta-grid">
          <div className="detail-meta"><p className="detail-meta__label">Début</p><p className="detail-meta__value detail-meta__value--sm">{formatDate(event.date_debut)} · {event.heure_debut}</p></div>
          <div className="detail-meta"><p className="detail-meta__label">Fin</p><p className="detail-meta__value detail-meta__value--sm">{formatDate(event.date_fin)} · {event.heure_fin}</p></div>
          <div className="detail-meta"><p className="detail-meta__label">Lieu</p><p className="detail-meta__value detail-meta__value--sm">{event.lieu}</p></div>
          <div className="detail-meta"><p className="detail-meta__label">Inscriptions</p><p className="detail-meta__value detail-meta__value--sm">{eventStatus[event.inscriptions_statut]}</p></div>
        </div>
        <div className="card__footer row row--between">
          <span>Créé par {event.createur?.nom_complet || 'un membre du campus'} · {event.createur?.role_libelle || 'Créateur'}{event.club ? ' · ' + event.club.nom : ''}</span>
          <span>Clôture : {event.date_limite_inscription ? formatDateTime(event.date_limite_inscription) : 'au début de l’événement'}</span>
        </div>
      </Card>
      {event.mon_inscription ? <Card padded><h2 className="card__title">Ma participation</h2><div className="row"><OperationBadge status={event.mon_inscription.statut_presence} /><Link to="/inscriptions">Mes inscriptions et mon historique</Link></div></Card> : null}
      {editing ? <EventEditor event={event} onClose={() => setEditing(false)} onSaved={async () => { setEditing(false); await refresh() }} /> : null}
      <ConfirmationDialog open={cancel} onClose={() => setCancel(false)} onConfirm={() => action('/api/events/' + eventId, 'delete')} loading={busy}
        title="Annuler cet événement ?" description="Les participants seront notifiés. L’événement et l’historique des inscriptions sont conservés." />
    </div>
  )
}
