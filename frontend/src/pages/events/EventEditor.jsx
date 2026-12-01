import { useState } from 'react'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Input from '../../components/Input'
import LookupSelect from '../../components/LookupSelect'
import Modal from '../../components/Modal'
import Select from '../../components/Select'
import useAuth from '../../hooks/useAuth'
import api from '../../services/api'
import { EVENT_STATUSES, notifyRefresh } from '../../utils/operations'
import { toDateTimeInput, toIsoDateTime } from '../../utils/format'

export default function EventEditor({ event, onClose, onSaved }) {
  const { user } = useAuth()
  const [form, setForm] = useState(() => ({
    titre: event?.titre || '', description: event?.description || '',
    date_debut: event?.date_debut || '', date_fin: event?.date_fin || '',
    heure_debut: event?.heure_debut || '10:00', heure_fin: event?.heure_fin || '12:00',
    lieu: event?.lieu || '', capacite_maximale: event?.capacite_maximale || 30, statut: event?.statut || 'brouillon',
    id_club: event?.id_club || '',
    date_limite_inscription: toDateTimeInput(event?.date_limite_inscription),
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState({})
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (submitEvent) => {
    submitEvent.preventDefault()
    setSaving(true)
    setError('')
    setErrors({})
    try {
      const payload = { ...form, id_club: form.id_club ? Number(form.id_club) : null,
        capacite_maximale: Number(form.capacite_maximale), date_limite_inscription: toIsoDateTime(form.date_limite_inscription) }
      if (event) await api.put('/api/events/' + event.id_evenement, payload)
      else await api.post('/api/events', payload)
      notifyRefresh()
      await onSaved()
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
    } finally { setSaving(false) }
  }
  const field = (key) => ({ value: form[key], onChange: (e) => update(key, e.target.value), error: errors[key]?.[0] })
  return (
    <Modal open onClose={saving ? undefined : onClose} title={event ? 'Modifier l’événement' : 'Créer un événement'} size="lg">
      <form onSubmit={submit} className="stack">
        {error ? <Alert variant="error" title="Enregistrement impossible">{error}</Alert> : null}
        <Input label="Titre" name="titre" required maxLength={200} {...field('titre')} />
        <div className="field">
          <label className="field__label" htmlFor="event-description">Description</label>
          <textarea id="event-description" className="textarea" maxLength={15000} value={form.description} onChange={(e) => update('description', e.target.value)} />
        </div>
        {!event && user.role === 'etudiant' ? <LookupSelect endpoint="/api/events/managed-clubs" label="Club" required
          value={form.id_club} onChange={(value) => update('id_club', value)} valueKey="id_club" labelKey="nom" /> : null}
        <div className="form-grid">
          <Input label="Date de début" type="date" name="date_debut" required {...field('date_debut')} />
          <Input label="Date de fin" type="date" name="date_fin" required {...field('date_fin')} />
          <Input label="Heure de début" type="time" name="heure_debut" required {...field('heure_debut')} />
          <Input label="Heure de fin" type="time" name="heure_fin" required {...field('heure_fin')} />
          <Input label="Lieu" name="lieu" required maxLength={255} {...field('lieu')} />
          <Input label="Capacité maximale" name="capacite_maximale" type="number" min="1" max="100000" required {...field('capacite_maximale')} />
          <Input label="Clôture des inscriptions" type="datetime-local" hint="Par défaut, les inscriptions ferment au début de l’événement." {...field('date_limite_inscription')} />
          <Select label="Statut" required value={form.statut} onChange={(e) => update('statut', e.target.value)} options={event ? EVENT_STATUSES : EVENT_STATUSES.slice(0, 2)} />
        </div>
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Fermer</Button>
          <Button type="submit" loading={saving} icon="check">Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}
