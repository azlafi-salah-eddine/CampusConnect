import DataTable from './DataTable'
import OperationBadge from './OperationBadge'
import { formatDateTime } from '../utils/format'

const activityLabels = {
  demande_adhesion: 'Demande d’adhésion', decision_adhesion: 'Décision d’adhésion', adhesion_acceptee: 'Club rejoint', depart_club: 'Départ du club',
  inscription_evenement: 'Inscription', desinscription_evenement: 'Désinscription', presence_evenement: 'Présence', correction_presence: 'Confirmation ou correction de présence',
}

const columns = [
  { key: 'type_activite', label: 'Nature', render: (row) => activityLabels[row.type_activite] || 'Activité' },
  { key: 'description', label: 'Activité' },
  { key: 'date_activite', label: 'Date', render: (row) => formatDateTime(row.date_activite) },
  { key: 'statut', label: 'Résultat', render: (row) => <OperationBadge status={row.statut} /> },
]

export default function ActivityHistoryTable(props) {
  return <DataTable columns={columns} rowKey="id_activite" {...props} />
}
