import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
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

export default function ReservationsPage() {
  const reservations = useApiList('/api/reservations')
  const requests = useApiList('/api/reservation-requests')
  const toast = useToast()

  const cancelReservation = async (row) => {
    try {
      await api.post('/api/reservations/' + row.id_reservation + '/cancel')
      notifyRefresh()
      toast.success('Réservation annulée')
      await reservations.refresh()
    } catch (error) {
      toast.error('Annulation impossible', error.message)
    }
  }

  const cancelRequest = async (row) => {
    try {
      await api.post('/api/reservation-requests/' + row.id_demande_reservation + '/cancel')
      notifyRefresh()
      toast.success('Demande annulée')
      await requests.refresh()
    } catch (error) {
      toast.error('Annulation impossible', error.message)
    }
  }

  const requestColumns = [
    { key: 'materiel', label: 'Matériel', render: (row) => <Link className="data-table__name" to={'/materiel/' + row.id_materiel}>{row.materiel?.nom}</Link> },
    { key: 'date_demande', label: 'Demandée le', render: (row) => formatDateTime(row.date_demande) },
    { key: 'date_debut', label: 'Début', render: (row) => formatDateTime(row.date_debut) },
    { key: 'date_fin', label: 'Fin', render: (row) => formatDateTime(row.date_fin) },
    { key: 'quantite', label: 'Quantité', align: 'end' },
    { key: 'statut', label: 'Statut', render: (row) => <OperationBadge status={row.statut} /> },
    { key: 'actions', label: 'Actions', render: (row) => row.permissions.annuler ? <div className="data-table__actions"><Button size="sm" variant="danger" onClick={() => cancelRequest(row)}>Annuler</Button></div> : null },
  ]

  const reservationColumns = [
    { key: 'materiel', label: 'Matériel', render: (row) => <Link className="data-table__name" to={'/materiel/' + row.id_materiel}>{row.materiel?.nom}</Link> },
    { key: 'date_debut', label: 'Début', render: (row) => formatDateTime(row.date_debut) },
    { key: 'date_fin', label: 'Fin', render: (row) => formatDateTime(row.date_fin) },
    { key: 'quantite', label: 'Quantité', align: 'end' },
    { key: 'statut', label: 'Statut', render: (row) => <OperationBadge status={row.statut} /> },
    { key: 'actions', label: 'Actions', render: (row) => row.permissions.annuler ? <div className="data-table__actions"><Button size="sm" variant="danger" onClick={() => cancelReservation(row)}>Annuler</Button></div> : null },
  ]

  return <div className="stack">
    <PageHeader eyebrow="Ressources" title="Réservations" subtitle="Suivez vos demandes, les décisions et l’historique de vos réservations." actions={<Link className="btn btn--primary" to="/materiel">Réserver du matériel</Link>} />
    {requests.error ? <Alert variant="error">{requests.error}</Alert> : null}
    {reservations.error ? <Alert variant="error">{reservations.error}</Alert> : null}
    <Card>
      <div className="card__header"><div><h2 className="card__title">Demandes de réservation</h2><p className="card__subtitle">Les demandes en attente peuvent être annulées avant leur traitement.</p></div></div>
      <div className="card__body card__body--flush">
        <ListToolbar list={requests} placeholder="Rechercher du matériel…" statuses={operationOptions(['en_attente', 'acceptee', 'refusee', 'annulee'])} />
        <DataTable label="Demandes de réservation" columns={requestColumns} rows={requests.rows} loading={requests.loading} rowKey="id_demande_reservation" />
        <Pagination {...requests} label="demandes" />
      </div>
    </Card>
    <Card>
      <div className="card__header"><div><h2 className="card__title">Réservations traitées</h2><p className="card__subtitle">Historique des réservations confirmées, refusées ou annulées.</p></div></div>
      <div className="card__body card__body--flush">
        <ListToolbar list={reservations} placeholder="Rechercher du matériel…" statuses={operationOptions(['confirmee', 'refusee', 'annulee'])} />
        <DataTable label="Historique des réservations" columns={reservationColumns} rows={reservations.rows} loading={reservations.loading} rowKey="id_reservation" />
        <Pagination {...reservations} label="réservations" />
      </div>
    </Card>
  </div>
}
