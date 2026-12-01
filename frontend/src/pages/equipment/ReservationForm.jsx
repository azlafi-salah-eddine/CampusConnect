import { useState } from 'react'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Input from '../../components/Input'
import Modal from '../../components/Modal'
import useApiRecord from '../../hooks/useApiRecord'
import api from '../../services/api'
import { notifyRefresh } from '../../utils/operations'
import { toIsoDateTime } from '../../utils/format'

export default function ReservationForm({ item, onClose, onSaved }) {
  const [form, setForm] = useState({ date_debut: '', date_fin: '', quantite: 1 })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const validDates = form.date_debut && form.date_fin && form.date_fin > form.date_debut
  const availability = useApiRecord(validDates ? '/api/equipment/' + item.id_materiel + '?date_debut=' + encodeURIComponent(toIsoDateTime(form.date_debut)) + '&date_fin=' + encodeURIComponent(toIsoDateTime(form.date_fin)) : null)
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await api.post('/api/reservations', { date_debut: toIsoDateTime(form.date_debut), date_fin: toIsoDateTime(form.date_fin), quantite: Number(form.quantite), id_materiel: item.id_materiel })
      notifyRefresh()
      await onSaved()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  return <Modal open onClose={saving ? undefined : onClose} title={'Réserver : ' + item.nom}>
    <form onSubmit={submit} className="stack">
      {error ? <Alert variant="error" title="Réservation impossible">{error}</Alert> : null}
      <Input type="datetime-local" label="Début" required value={form.date_debut} onChange={(e) => update('date_debut', e.target.value)} />
      <Input type="datetime-local" label="Fin" required value={form.date_fin} onChange={(e) => update('date_fin', e.target.value)} />
      <Input type="number" label="Quantité" min="1" max={item.quantite_totale} required value={form.quantite} onChange={(e) => update('quantite', e.target.value)} />
      {validDates ? <p className="field__hint">{availability.loading ? 'Vérification de la disponibilité…' : availability.error || (availability.data?.quantite_disponible ?? '—') + ' unité(s) disponible(s) sur cette période.'}</p> : null}
      <p className="field__hint">Votre demande sera traitée par l’administration. Vous recevrez une notification de sa décision.</p>
      <div className="form-actions"><Button variant="secondary" onClick={onClose} disabled={saving}>Fermer</Button><Button type="submit" loading={saving}>Envoyer la demande</Button></div>
    </form>
  </Modal>
}
