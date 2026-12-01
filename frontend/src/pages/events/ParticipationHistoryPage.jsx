import Alert from '../../components/Alert'
import Card from '../../components/Card'
import DataTable from '../../components/DataTable'
import ListToolbar from '../../components/ListToolbar'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import OperationBadge from '../../components/OperationBadge'
import useApiList from '../../hooks/useApiList'
import { formatDateTime } from '../../utils/format'
import { operationOptions } from '../../utils/operations'

export default function ParticipationHistoryPage() {
  const list = useApiList('/api/participation-history')
  const columns = [
    { key: 'description', label: 'Activité' },
    { key: 'date_activite', label: 'Date', render: (row) => formatDateTime(row.date_activite) },
    { key: 'statut', label: 'Résultat', render: (row) => <OperationBadge status={row.statut} /> },
  ]
  return <div className="stack"><PageHeader eyebrow="Mes activités" title="Historique de participation" subtitle="Vos inscriptions, désinscriptions et confirmations de présence." />
    {list.error ? <Alert variant="error">{list.error}</Alert> : null}
    <Card><ListToolbar list={list} placeholder="Rechercher une activité…" statuses={operationOptions(['confirmee', 'desinscrite', 'present', 'absent'])} />
      <DataTable label="Historique personnel" columns={columns} rows={list.rows} loading={list.loading} rowKey="id_historique" /><Pagination {...list} label="activités" /></Card>
  </div>
}
