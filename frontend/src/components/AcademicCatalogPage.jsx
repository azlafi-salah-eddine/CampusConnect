import { useState } from 'react'
import Alert from './Alert'
import Badge from './Badge'
import Button from './Button'
import Card from './Card'
import ConfirmationDialog from './ConfirmationDialog'
import DataTable from './DataTable'
import Input from './Input'
import ListToolbar from './ListToolbar'
import Modal from './Modal'
import PageHeader from './PageHeader'
import Pagination from './Pagination'
import Select from './Select'
import useApiList from '../hooks/useApiList'
import useToast from '../hooks/useToast'
import api from '../services/api'

const catalogues = {
  filieres: { key: 'id_filiere', title: 'Gestion des filières', label: 'Filière', singular: 'une filière', plural: 'filières', active: 'Active', inactive: 'Désactivée', max: 150 },
}

export default function AcademicCatalogPage({ kind }) {
  const config = catalogues[kind]
  const path = '/api/admin/' + kind
  const list = useApiList(path)
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ nom: '', active: '1' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deactivating, setDeactivating] = useState(null)
  const open = (item = {}) => {
    setEditing(item); setForm({ nom: item.nom || '', active: item.active === false ? '0' : '1' }); setErrors({}); setError('')
  }
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setErrors({}); setError('')
    try {
      const payload = { nom: form.nom.trim(), active: form.active === '1' }
      if (editing[config.key]) await api.put(path + '/' + editing[config.key], payload)
      else await api.post(path, payload)
      setEditing(null); toast.success('Enregistrement effectué'); await list.refresh()
    } catch (err) { setErrors(err.errors || {}); setError(err.message) }
    finally { setBusy(false) }
  }
  const deactivate = async () => {
    setBusy(true)
    try {
      await api.delete(path + '/' + deactivating[config.key])
      setDeactivating(null); toast.success('Désactivation effectuée'); await list.refresh()
    } catch (err) { toast.error('Action impossible', err.message) }
    finally { setBusy(false) }
  }
  const columns = [
    { key: 'nom', label: config.label },
    { key: 'active', label: 'Statut', render: (item) => <Badge tone={item.active ? 'cyan' : 'muted'}>{item.active ? config.active : config.inactive}</Badge> },
    { key: 'etudiants_count', label: 'Étudiants associés' },
    { key: 'actions', label: 'Actions', render: (item) => <div className="data-table__actions">
      <Button size="sm" variant="secondary" onClick={() => open(item)}>Modifier</Button>
      {item.active && <Button size="sm" variant="danger" onClick={() => setDeactivating(item)}>Désactiver</Button>}
    </div> },
  ]
  return <div className="stack">
    <PageHeader eyebrow="Administration" title={config.title} subtitle={`Gérez les ${config.plural} proposés lors de l’inscription et conservez les relations des étudiants.`}
      actions={<Button icon="plus" onClick={() => open()}>Ajouter {config.singular}</Button>} />
    {list.error && <Alert variant="error">{list.error}<Button variant="ghost" onClick={() => list.refresh()}>Réessayer</Button></Alert>}
    <Card>
      <ListToolbar list={list} placeholder={`Rechercher ${config.singular}…`} />
      <DataTable label={config.title} columns={columns} rows={list.rows} loading={list.loading} rowKey={config.key} />
      <Pagination {...list} label={config.plural} />
    </Card>
    {editing && <Modal open onClose={() => !busy && setEditing(null)} title={`${editing[config.key] ? 'Modifier' : 'Ajouter'} ${config.singular}`}>
      <form className="stack" onSubmit={save}>
        {error && <Alert variant="error">{error}</Alert>}
        <Input label="Libellé" name="nom" value={form.nom} onChange={(event) => setForm({ ...form, nom: event.target.value })} maxLength={config.max} required error={errors.nom} />
        <Select label="Statut" name="active" value={form.active} onChange={(event) => setForm({ ...form, active: event.target.value })}
          options={[{ value: '1', label: config.active }, { value: '0', label: config.inactive }]} error={errors.active} />
        <div className="row"><Button type="submit" loading={busy}>Enregistrer</Button><Button variant="ghost" disabled={busy} onClick={() => setEditing(null)}>Annuler</Button></div>
      </form>
    </Modal>}
    <ConfirmationDialog open={Boolean(deactivating)} onClose={() => setDeactivating(null)} onConfirm={deactivate} loading={busy}
      title={`Désactiver « ${deactivating?.nom || ''} » ?`} confirmLabel="Désactiver"
      description="Ce choix ne sera plus proposé aux nouveaux étudiants. Les profils et les relations existants seront conservés." />
  </div>
}
