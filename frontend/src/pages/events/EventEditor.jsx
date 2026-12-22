import { useEffect, useRef, useState } from 'react'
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
import { eventFormData, validateEventImages } from '../../utils/eventImages'

function ImageFilePreview({ file }) {
  const image = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={image} alt={'Aperçu de ' + file.name} />
}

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
  const [files, setFiles] = useState([])
  const [removed, setRemoved] = useState([])
  const [fileError, setFileError] = useState('')
  const existingImages = event?.images || []
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const submit = async (submitEvent) => {
    submitEvent.preventDefault()
    const invalid = validateEventImages(files, existingImages.length - removed.length)
    setFileError(invalid)
    if (invalid) return
    setSaving(true)
    setError('')
    setErrors({})
    try {
      const payload = { ...form, id_club: form.id_club ? Number(form.id_club) : null,
        capacite_maximale: Number(form.capacite_maximale), date_limite_inscription: toIsoDateTime(form.date_limite_inscription) }
      const data = eventFormData(payload, files, removed)
      if (event) await api.post('/api/events/' + event.id_evenement, data)
      else await api.post('/api/events', data)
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
        <fieldset className="event-image-picker" disabled={saving}>
          <legend className="field__label">Images de l’événement</legend>
          <p className="field__hint">6 images au total · JPG, PNG ou WEBP · 2 Mo par image · 6 Mo par envoi. Pour remplacer une image, retirez-la puis ajoutez la nouvelle.</p>
          {existingImages.length > 0 && <div className="event-image-picker__grid">
            {existingImages.map((image, index) => <label key={image.id} className={removed.includes(image.id) ? 'is-removed' : ''}>
              <img src={image.url} alt={'Image existante ' + (index + 1)} />
              <span><input type="checkbox" checked={removed.includes(image.id)} onChange={(e) => setRemoved((current) => e.target.checked ? [...current, image.id] : current.filter((id) => id !== image.id))} /> Retirer l’image {index + 1}</span>
            </label>)}
          </div>}
          <Input label="Ajouter des images" type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => {
            const next = [...files, ...Array.from(e.target.files || [])]
            const invalid = validateEventImages(next, existingImages.length - removed.length)
            setFileError(invalid)
            if (!invalid) setFiles(next)
            e.target.value = ''
          }} />
          {files.length > 0 && <div className="event-image-picker__grid">
            {files.map((file, index) => <div key={file.name + '-' + index}>
              <ImageFilePreview file={file} />
              <Button size="sm" variant="secondary" onClick={() => setFiles((current) => current.filter((_, position) => position !== index))}>Retirer {file.name}</Button>
            </div>)}
          </div>}
          {fileError && <p className="field__error" role="alert">{fileError}</p>}
          {Object.entries(errors).filter(([key]) => key.startsWith('images') || key.startsWith('remove_images')).map(([key, messages]) => <p key={key} className="field__error" role="alert">{messages[0]}</p>)}
        </fieldset>
        <div className="form-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Fermer</Button>
          <Button type="submit" loading={saving} icon="check">Enregistrer</Button>
        </div>
      </form>
    </Modal>
  )
}
