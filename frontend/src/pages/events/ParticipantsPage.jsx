import { useState } from 'react'
import { useParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import DataTable from '../../components/DataTable'
import ListToolbar from '../../components/ListToolbar'
import OperationBadge from '../../components/OperationBadge'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import StatCard from '../../components/StatCard'
import useApiList from '../../hooks/useApiList'
import useApiRecord from '../../hooks/useApiRecord'
import useToast from '../../hooks/useToast'
import api from '../../services/api'
import { operationOptions } from '../../utils/operations'
import { formatDateTime } from '../../utils/format'

export default function ParticipantsPage() {
  const { eventId } = useParams()
  const event = useApiRecord('/api/events/' + eventId)
  const list = useApiList('/api/events/' + eventId + '/participants')
  const history = useApiList('/api/events/' + eventId + '/attendance-history')
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  const update = async (row, status) => {
    setBusy(row.id_inscription)
    try { await api.patch('/api/registrations/' + row.id_inscription + '/attendance', { statut_presence: status }); toast.success('Présence enregistrée'); await Promise.all([list.refresh(), history.refresh()]) }
    catch (err) { toast.error('Mise à jour impossible', err.message) }
    finally { setBusy(null) }
  }
  const stats = list.extra.statistiques || {}
  const columns = [
    { key: 'etudiant', label: 'Participant', render: (row) => <span className="data-table__name">{row.etudiant?.nom_complet}</span> },
    { key: 'statut_inscription', label: 'Inscription', render: (row) => <OperationBadge status={row.statut_inscription} /> },
    { key: 'statut_presence', label: 'Présence', render: (row) => <OperationBadge status={row.statut_presence} /> },
    { key: 'actions', label: 'Actions', render: (row) => event.data?.permissions.presences && row.statut_inscription === 'confirmee' ? <div className="data-table__actions">
      <Button size="sm" variant="soft" disabled={busy !== null} onClick={() => update(row, 'present')}>Présent</Button>
      <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => update(row, 'absent')}>Absent</Button>
    </div> : null },
  ]
  const historyColumns = [
    { key: 'etudiant', label: 'Participant', render: (row) => [row.etudiant?.prenom, row.etudiant?.nom].filter(Boolean).join(' ') },
    { key: 'date_activite', label: 'Modification', render: (row) => formatDateTime(row.date_activite) },
    { key: 'avant', label: 'Avant', render: (row) => <OperationBadge status={row.details?.avant || 'en_attente'} /> },
    { key: 'statut', label: 'Après', render: (row) => <OperationBadge status={row.statut} /> },
  ]
  return (
    <div className="stack">
      <PageHeader eyebrow="Événements" title="Participants et présences" subtitle={event.data?.titre} />
      {list.error || event.error ? <Alert variant="error">{list.error || event.error}</Alert> : null}
      <div className="grid grid--3">
        <StatCard icon="checkCircle" label="Présents" value={Number(stats.present || 0)} tone="cyan" />
        <StatCard icon="xCircle" label="Absents" value={Number(stats.absent || 0)} tone="navy" />
        <StatCard icon="clock" label="À confirmer" value={Number(stats.en_attente || 0)} tone="coral" />
      </div>
      <Card><ListToolbar list={list} placeholder="Rechercher un participant…" statuses={operationOptions(['en_attente', 'present', 'absent'])} />
        <DataTable label="Participants de l’événement" columns={columns} rows={list.rows} loading={list.loading} rowKey="id_inscription" />
        <Pagination {...list} label="participants" />
      </Card>
      <Card>
        <div className="card__header"><h2 className="card__title">Historique des présences</h2></div>
        {history.error ? <Alert variant="error">{history.error}</Alert> : null}
        <ListToolbar list={history} placeholder="Rechercher dans l’historique…" statuses={operationOptions(['present', 'absent'])} />
        <DataTable label="Historique des présences" columns={historyColumns} rows={history.rows} loading={history.loading} rowKey="id_historique" />
        <Pagination {...history} label="modifications" />
      </Card>
    </div>
  )
}
