import { useState } from 'react'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Input from '../../components/Input'
import LookupSelect from '../../components/LookupSelect'
import Modal from '../../components/Modal'
import Select from '../../components/Select'
import api from '../../services/api'
import { operationOptions } from '../../utils/operations'

export default function EquipmentEditor({ item, onClose, onSaved }) {
  const [form, setForm] = useState({ nom: item?.nom || '', description: item?.description || '', quantite_totale: item?.quantite_totale ?? 1, etat: item?.etat || 'disponible', id_categorie: item?.id_categorie || '' })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [category, setCategory] = useState('')
  const [categoryVersion, setCategoryVersion] = useState(0)
  const [categoryLabel, setCategoryLabel] = useState(item?.categorie?.nom_categorie)
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const addCategory = async () => {
    if (!category.trim()) return
    setSaving(true)
    try {
      const { data } = await api.post('/api/categories', { nom_categorie: category.trim() })
      update('id_categorie', data.data.id_categorie)
      setCategoryLabel(data.data.nom_categorie)
      setCategory('')
      setCategoryVersion((current) => current + 1)
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = { ...form, id_categorie: Number(form.id_categorie), quantite_totale: Number(form.quantite_totale) }
      if (item) await api.put('/api/equipment/' + item.id_materiel, payload)
      else await api.post('/api/equipment', payload)
      await onSaved()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  return <Modal open onClose={saving ? undefined : onClose} title={item ? 'Modifier le matériel' : 'Ajouter du matériel'} size="lg">
    <form className="stack" onSubmit={submit}>
      {error ? <Alert variant="error" title="Enregistrement impossible">{error}</Alert> : null}
      <Input label="Nom" required maxLength={180} value={form.nom} onChange={(e) => update('nom', e.target.value)} />
      <div className="field"><label className="field__label" htmlFor="material-description">Description</label>
        <textarea id="material-description" className="textarea" maxLength={5000} value={form.description} onChange={(e) => update('description', e.target.value)} /></div>
      <div className="form-grid">
        <Input label="Quantité totale" type="number" required min="0" max="100000" value={form.quantite_totale} onChange={(e) => update('quantite_totale', e.target.value)} />
        <Select label="État" required options={operationOptions(['disponible', 'maintenance', 'hors_service'])} value={form.etat} onChange={(e) => update('etat', e.target.value)} />
      </div>
      <LookupSelect key={categoryVersion} endpoint="/api/categories" label="Catégorie" required value={form.id_categorie} selectedLabel={categoryLabel}
        onChange={(value) => update('id_categorie', value)} valueKey="id_categorie" labelKey="nom_categorie" />
      <details className="lookup-category"><summary>Ajouter une catégorie</summary><div className="stack stack--sm">
        <Input label="Nom de la nouvelle catégorie" value={category} onChange={(e) => setCategory(e.target.value)} maxLength={150} />
        <Button variant="secondary" size="sm" onClick={addCategory} disabled={saving || !category.trim()}>Créer cette catégorie</Button>
      </div></details>
      <div className="form-actions"><Button variant="secondary" onClick={onClose} disabled={saving}>Fermer</Button><Button type="submit" loading={saving}>Enregistrer</Button></div>
    </form>
  </Modal>
}
