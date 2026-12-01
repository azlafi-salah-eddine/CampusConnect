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

export default function RegistrationsPage() {
  const list = useApiList('/api/registrations')
  const toast = useToast()
  const cancel = async (row) => {
    try { await api.post('/api/registrations/' + row.id_inscription + '/cancel'); notifyRefresh(); toast.success('Inscription annulée'); await list.refresh() }
    catch (err) { toast.error('Annulation impossible', err.message) }
  }
  const columns = [
    { key: 'evenement', label: 'Événement', render: (row) => <Link className="data-table__name" to={'/evenements/' + row.id_evenement}>{row.evenement?.titre}</Link> },
    { key: 'date_inscription', label: 'Inscription', render: (row) => formatDateTime(row.date_inscription) },
    { key: 'statut_inscription', label: 'Statut', render: (row) => <OperationBadge status={row.statut_inscription} /> },
    { key: 'statut_presence', label: 'Présence', render: (row) => <OperationBadge status={row.statut_presence} /> },
    { key: 'actions', label: 'Actions', render: (row) => row.permissions?.annuler ? <div className="data-table__actions"><Button size="sm" variant="danger" onClick={() => cancel(row)}>Me désinscrire</Button></div> : null },
  ]
  return (
    <div className="stack">
      <PageHeader eyebrow="Mes activités" title="Mes inscriptions" subtitle="Retrouvez les inscriptions, annulations et présences liées à vos événements."
        actions={<Link className="btn btn--secondary" to="/participations">Historique de participation</Link>} />
      {list.error ? <Alert variant="error">{list.error}</Alert> : null}
      <Card>
        <ListToolbar list={list} placeholder="Rechercher un événement…" statuses={operationOptions(['confirmee', 'desinscrite', 'annulee_evenement'])} />
        <DataTable label="Mes inscriptions aux événements" columns={columns} rows={list.rows} loading={list.loading} rowKey="id_inscription" empty={{ icon: 'calendar', title: 'Aucune inscription', description: 'Inscrivez-vous à un événement publié pour le retrouver ici.' }} />
        <Pagination {...list} label="inscriptions" />
      </Card>
    </div>
  )
}
