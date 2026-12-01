import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import DataTable from '../../components/DataTable'
import ListToolbar from '../../components/ListToolbar'
import Badge from '../../components/Badge'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useNotifications from '../../hooks/useNotifications'
import useApiList from '../../hooks/useApiList'
import useToast from '../../hooks/useToast'
import { formatDateTime } from '../../utils/format'

export default function NotificationsPage() {
  const list = useApiList('/api/notifications')
  const notifications = useNotifications()
  const toast = useToast()
  const read = async (id) => {
    try { await notifications.read(id); await list.refresh() }
    catch (err) { toast.error('Lecture impossible', err.message) }
  }
  const readAll = async () => {
    try { await notifications.readAll(); await list.refresh(); toast.success('Toutes les notifications sont lues') }
    catch (err) { toast.error('Action impossible', err.message) }
  }
  const columns = [
    { key: 'titre', label: 'Notification', render: (row) => <div><p className="data-table__name">{row.titre}</p><p className="data-table__meta">{row.contenu}</p></div> },
    { key: 'date_creation', label: 'Reçue le', render: (row) => formatDateTime(row.date_creation) },
    { key: 'statut_lecture', label: 'Lecture', render: (row) => <Badge tone={row.statut_lecture ? 'muted' : 'coral'}>{row.statut_lecture ? 'Lue' : 'Non lue'}</Badge> },
    { key: 'actions', label: 'Actions', render: (row) => <div className="data-table__actions">
      {row.url ? <Link className="btn btn--soft btn--sm" to={row.url} onClick={() => read(row.id_notification)}>Consulter</Link> : null}
      {!row.statut_lecture ? <Button variant="secondary" size="sm" onClick={() => read(row.id_notification)}>Marquer comme lue</Button> : null}
    </div> },
  ]
  return <div className="stack">
    <PageHeader eyebrow="Mon espace" title="Notifications" subtitle="Les informations et décisions qui vous concernent."
      actions={<Button variant="secondary" icon="check" disabled={!notifications.unread} onClick={readAll}>Tout marquer comme lu</Button>} />
    {list.error ? <Alert variant="error">{list.error}</Alert> : null}
    <Card><ListToolbar list={list} placeholder="Rechercher une notification…">
      <label className="checkbox"><input type="checkbox" checked={Boolean(list.filters.unread)} onChange={(e) => list.filter('unread', e.target.checked ? 1 : 0)} />Non lues uniquement</label>
    </ListToolbar><DataTable label="Mes notifications" columns={columns} rows={list.rows} loading={list.loading} rowKey="id_notification"
      empty={{ icon: 'bell', title: 'Aucune notification', description: 'Les confirmations et décisions apparaîtront ici.' }} />
      <Pagination {...list} label="notifications" /></Card>
  </div>
}
