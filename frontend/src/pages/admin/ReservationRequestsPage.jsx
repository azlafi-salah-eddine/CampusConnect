import { useState } from 'react'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import DataTable from '../../components/DataTable'
import ListToolbar from '../../components/ListToolbar'
import OperationBadge from '../../components/OperationBadge'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useApiList from '../../hooks/useApiList'
import useToast from '../../hooks/useToast'
import api from '../../services/api'
import { formatDateTime } from '../../utils/format'
import { notifyRefresh, operationOptions } from '../../utils/operations'

export default function ReservationRequestsPage() {
  const list = useApiList('/api/reservation-requests')
  const toast = useToast()
  const [decision, setDecision] = useState(null)
  const [saving, setSaving] = useState(false)

  const submitDecision = async () => {
    if (!decision) return
    setSaving(true)
    try {
      const { data } = await api.post('/api/reservation-requests/' + decision.row.id_demande_reservation + '/decision', { decision: decision.value })
      notifyRefresh()
      toast.success(data.message || 'Demande traitée')
      setDecision(null)
      await list.refresh()
    } catch (error) {
      toast.error('Décision impossible', error.message)
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { key: 'materiel', label: 'Matériel', render: (row) => row.materiel?.nom },
    { key: 'utilisateur', label: 'Demandeur', render: (row) => row.utilisateur?.nom_complet },
    { key: 'date_demande', label: 'Demandée le', render: (row) => formatDateTime(row.date_demande) },
    { key: 'periode', label: 'Période', render: (row) => <span>{formatDateTime(row.date_debut)}<br />{formatDateTime(row.date_fin)}</span> },
    { key: 'quantite', label: 'Quantité', align: 'end' },
    { key: 'statut', label: 'Statut', render: (row) => <OperationBadge status={row.statut} /> },
    { key: 'administrateur_decision', label: 'Décision par', render: (row) => row.administrateur_decision?.nom_complet || '—' },
    { key: 'actions', label: 'Actions', render: (row) => row.permissions.decider ? <div className="data-table__actions">
      <Button size="sm" onClick={() => setDecision({ row, value: 'acceptee' })}>Accepter</Button>
      <Button size="sm" variant="danger" onClick={() => setDecision({ row, value: 'refusee' })}>Refuser</Button>
    </div> : null },
  ]

  return <div className="stack">
    <PageHeader eyebrow="Administration" title="Demandes de réservation" subtitle="Vérifiez les stocks et les périodes avant de traiter les demandes de matériel." />
    {list.error ? <Alert variant="error">{list.error}</Alert> : null}
    <Card>
      <ListToolbar list={list} placeholder="Rechercher un matériel ou un demandeur…" statuses={operationOptions(['en_attente', 'acceptee', 'refusee', 'annulee'])} />
      <DataTable label="Demandes de réservation de matériel" columns={columns} rows={list.rows} loading={list.loading} rowKey="id_demande_reservation" />
      <Pagination {...list} label="demandes" />
    </Card>
    <ConfirmationDialog
      open={Boolean(decision)}
      onClose={() => setDecision(null)}
      onConfirm={submitDecision}
      loading={saving}
      tone={decision?.value === 'refusee' ? 'danger' : 'info'}
      title={decision?.value === 'acceptee' ? 'Accepter la demande' : 'Refuser la demande'}
      description={decision?.value === 'acceptee'
        ? 'La disponibilité sera vérifiée une dernière fois. Une réservation sera créée si le stock le permet.'
        : 'Le demandeur sera informé du refus. Cette décision ne peut pas être annulée.'}
      confirmLabel={decision?.value === 'acceptee' ? 'Accepter' : 'Refuser'}
    />
  </div>
}
