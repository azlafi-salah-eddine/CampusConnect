import { useState } from 'react'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ActivityHistoryTable from '../../components/ActivityHistoryTable'
import ListToolbar from '../../components/ListToolbar'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useApiList from '../../hooks/useApiList'
import useApiRecord from '../../hooks/useApiRecord'
import useToast from '../../hooks/useToast'
import api from '../../services/api'
import { operationOptions } from '../../utils/operations'

export default function ParticipationHistoryPage() {
  const list = useApiList('/api/activity-history')
  const sharing = useApiRecord('/api/activity-history/share')
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const toggleSharing = async () => {
    setBusy(true)
    try {
      await api.put('/api/activity-history/share', { actif: !sharing.data?.actif })
      await sharing.refresh()
      toast.success(sharing.data?.actif ? 'Partage désactivé : le lien est révoqué.' : 'Partage activé.')
    } catch (err) { toast.error('Partage impossible', err.message) }
    finally { setBusy(false) }
  }
  return <div className="stack"><PageHeader eyebrow="Mes activités" title="Mon historique d’activités" subtitle="Vos adhésions, inscriptions et présences, des plus récentes aux plus anciennes." />
    {list.error ? <Alert variant="error">{list.error}</Alert> : null}
    <Card padded className="history-sharing">
      <h2 className="card__title">Partager mon parcours</h2>
      <p>Le lien public affiche votre nom, les clubs rejoints et vos présences actuellement confirmées à des événements publics. Les demandes en attente ou refusées, coordonnées et messages restent privés. Toute personne disposant du lien peut consulter ces informations.</p>
      <p>Vous pouvez désactiver le partage à tout moment. Une nouvelle activation crée un nouveau lien.</p>
      {sharing.error && <Alert variant="error">{sharing.error}</Alert>}
      <div className="row">
        <Button variant={sharing.data?.actif ? 'danger' : 'secondary'} disabled={sharing.loading || !sharing.data} loading={busy} onClick={toggleSharing}>
          {sharing.data?.actif ? 'Désactiver le partage public' : 'Activer le partage public'}
        </Button>
      </div>
      {sharing.data?.actif && sharing.data.url && <>
        <label className="field__label" htmlFor="history-share-url">Mon lien public</label>
        <input id="history-share-url" className="input" readOnly value={sharing.data.url} onFocus={(e) => e.target.select()} />
        <div className="row">
          <Button variant="secondary" size="sm" onClick={async () => {
            try { await navigator.clipboard.writeText(sharing.data.url); toast.success('Lien copié') }
            catch { toast.error('Copie indisponible', 'Sélectionnez le lien puis copiez-le manuellement.') }
          }}>Copier le lien</Button>
          {typeof navigator.share === 'function' && <Button variant="secondary" size="sm" onClick={async () => {
            try { await navigator.share({ title: 'Mon parcours EduLink', url: sharing.data.url }) }
            catch (err) { if (err.name !== 'AbortError') toast.error('Partage indisponible', 'Copiez le lien pour le partager.') }
          }}>Partager</Button>}
          <a href={sharing.data.url} target="_blank" rel="noopener noreferrer" className="btn btn--ghost btn--sm">Voir la version publique</a>
        </div>
      </>}
    </Card>
    <Card><ListToolbar list={list} placeholder="Rechercher une activité…" statuses={operationOptions(['en_attente', 'acceptee', 'refusee', 'quitte', 'confirmee', 'desinscrite', 'present', 'absent', 'annulee'])} />
      <ActivityHistoryTable label="Historique personnel" rows={list.rows} loading={list.loading} /><Pagination {...list} label="activités" /></Card>
  </div>
}
