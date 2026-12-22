import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import EmptyState from '../../components/EmptyState'
import FiliereSelect from '../../components/FiliereSelect'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import InterestSelector from '../../components/InterestSelector'
import PageHeader from '../../components/PageHeader'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { getStudentDashboard } from '../../services/dashboardService'
import { saveInterests } from '../../services/interestService'
import { updateProfile } from '../../services/profileService'
import { ROLE_LABELS, statusMeta } from '../../utils/constants'
import { formatDate, formatDateTime } from '../../utils/format'
import { STUDENT_INTERESTS } from '../../utils/interests'

function buildForm(user) {
  const profil = user?.profil || {}
  return {
    nom: user?.nom || '', prenom: user?.prenom || '', email: user?.email || '',
    id_filiere: profil.id_filiere || '',
    fonction: profil.fonction || '', organisme: profil.organisme || '',
    niveau_acces: profil.niveau_acces || '',
    current_password: '', password: '', password_confirmation: '',
  }
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const fileInputRef = useRef(null)

  const [form, setForm] = useState(() => buildForm(user))
  const [initialForm, setInitialForm] = useState(() => buildForm(user))
  const [errors, setErrors] = useState({})
  const [globalError, setGlobalError] = useState('')
  const [saving, setSaving] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [overview, setOverview] = useState(null)
  const [selectedInterests, setSelectedInterests] = useState(() => user?.profil?.interests || [])
  const [savingInterests, setSavingInterests] = useState(false)
  const [interestError, setInterestError] = useState('')

  const role = user?.role
  const profil = user?.profil || {}
  const isStudent = role === 'etudiant'

  const loadOverview = useCallback(async () => {
    if (!isStudent) return
    try { setOverview(await getStudentDashboard()) } catch { setOverview(null) }
  }, [isStudent])

  useEffect(() => { loadOverview() }, [loadOverview])
  useEffect(() => { setSelectedInterests(user?.profil?.interests || []) }, [user?.profil?.interests])

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    if (errors[name]) {
      setErrors((current) => { const next = { ...current }; delete next[name]; return next })
    }
  }

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErrors((current) => ({ ...current, photo: 'Le fichier doit être une image.' }))
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrors((current) => ({ ...current, photo: 'La photo ne doit pas dépasser 2 Mo.' }))
      return
    }
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    setRemovePhoto(false)
    setErrors((current) => { const next = { ...current }; delete next.photo; return next })
  }

  const handleRemovePhoto = () => {
    setPhotoFile(null)
    setPhotoPreview(null)
    setRemovePhoto(true)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleReset = () => {
    setForm(initialForm)
    setErrors({})
    setGlobalError('')
    setPhotoFile(null)
    setPhotoPreview(null)
    setRemovePhoto(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const validate = () => {
    const next = {}
    if (!form.nom.trim()) next.nom = 'Le nom est obligatoire.'
    if (!form.prenom.trim()) next.prenom = 'Le prénom est obligatoire.'
    if (!form.email.trim()) {
      next.email = "L'adresse email est obligatoire."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "L'adresse email n'est pas valide."
    }
    if (form.password) {
      if (form.password.length < 8) next.password = 'Le nouveau mot de passe doit contenir au moins 8 caractères.'
      if (!form.current_password) next.current_password = 'Le mot de passe actuel est obligatoire.'
      if (form.password !== form.password_confirmation) next.password_confirmation = 'La confirmation ne correspond pas.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setGlobalError('')
    if (!validate()) return
    setSaving(true)

    try {
      const payload = new FormData()
      payload.append('nom', form.nom.trim())
      payload.append('prenom', form.prenom.trim())
      payload.append('email', form.email.trim())
      if (role === 'etudiant') {
        if (form.id_filiere) payload.append('id_filiere', form.id_filiere)
      }
      if (role === 'organisateur') {
        payload.append('fonction', form.fonction.trim())
        payload.append('organisme', form.organisme.trim())
      }
      if (role === 'administrateur') payload.append('niveau_acces', form.niveau_acces.trim())
      if (form.current_password) payload.append('current_password', form.current_password)
      if (form.password) {
        payload.append('password', form.password)
        payload.append('password_confirmation', form.password_confirmation)
      }
      if (removePhoto) payload.append('remove_photo', '1')
      if (photoFile) payload.append('photo', photoFile)

      const updatedUser = await updateProfile(payload)
      if (updatedUser.verification_required) {
        updateUser(null)
        navigate('/verify-email', { replace: true, state: { ...updatedUser, role } })
        return
      }

      const nextForm = buildForm(updatedUser)
      updateUser(updatedUser)
      setForm(nextForm)
      setInitialForm(nextForm)
      setPhotoFile(null)
      setPhotoPreview(null)
      setRemovePhoto(false)
      setErrors({})
      if (fileInputRef.current) fileInputRef.current.value = ''
      toast.success('Profil mis à jour', 'Vos informations ont bien été enregistrées.')
    } catch (error) {
      setErrors(error.errors || {})
      setGlobalError(error.message)
    } finally {
      setSaving(false)
    }
  }

  const toggleInterest = (value) => {
    setInterestError('')
    setSelectedInterests((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))
  }

  const handleSaveInterests = async () => {
    setSavingInterests(true)
    setInterestError('')
    try {
      const data = await saveInterests(selectedInterests)
      if (data.user) updateUser(data.user)
      setSelectedInterests(data.selected || selectedInterests)
      toast.success('Centres d’intérêt enregistrés', 'Votre profil a été mis à jour.')
    } catch (err) {
      setInterestError(err.message)
    } finally {
      setSavingInterests(false)
    }
  }

  const clubs = overview?.clubs_disponibles || []
  const myClubs = clubs.filter((club) => club.adhesion_statut === 'acceptee' || club.adhesion_statut === 'en_attente')
  const activities = overview?.activites_recentes || []


  return (
    <div className="profile-page">
      <PageHeader
        eyebrow="Compte"
        title="Mon profil"
        subtitle={isStudent
          ? 'Vos informations personnelles, vos centres d’intérêt et votre activité sur le campus.'
          : 'Mettez à jour vos informations personnelles et votre mot de passe.'}
      />

      <div className="profile-layout">
        <Card className="profile-summary profile-summary--clean">
          <div className="profile-summary__avatar-wrap">
            <Avatar src={photoPreview || (removePhoto ? null : user?.photo_profil)} name={user?.nom_complet} size="xl" />
            <button
              type="button"
              className="profile-photo-button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Changer la photo de profil"
            >
              <Icon name="camera" size={15} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="profile-photo-input"
              onChange={handlePhotoChange}
            />
          </div>

          <h2 className="profile-summary__name">{user?.nom_complet}</h2>
          <p className="profile-summary__email">{user?.email}</p>

          <div className="profile-summary__badges">
            <Badge tone="blue">{ROLE_LABELS[role]}</Badge>
            <Badge tone={user?.statut === 'actif' ? 'cyan' : 'navy'} dot>
              {user?.statut === 'actif' ? 'Compte actif' : 'Compte désactivé'}
            </Badge>
          </div>

          {errors.photo ? <p className="field__error profile-photo-error">{errors.photo}</p> : null}

          <div className="profile-summary__photo-actions">
            <Button size="sm" variant="secondary" icon="camera" onClick={() => fileInputRef.current?.click()}>
              Changer la photo
            </Button>
            {removePhoto ? (
              <Badge tone="coral">Suppression après enregistrement</Badge>
            ) : user?.photo_profil || photoFile ? (
              <Button size="sm" variant="ghost" icon="trash" onClick={handleRemovePhoto}>Retirer</Button>
            ) : null}
          </div>

          <div className="profile-summary__meta">
            {role === 'etudiant' ? (
              <>
                <div className="info-row">
                  <span className="info-row__label">Filière</span>
                  <span className="info-row__value">{profil.filiere || '—'}</span>
                </div>
              </>
            ) : null}

            {role === 'organisateur' ? (
              <>
                <div className="info-row">
                  <span className="info-row__label">Fonction</span>
                  <span className="info-row__value">{profil.fonction || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Organisme</span>
                  <span className="info-row__value">{profil.organisme || '—'}</span>
                </div>
              </>
            ) : null}

            {role === 'administrateur' ? (
              <div className="info-row">
                <span className="info-row__label">Niveau d’accès</span>
                <span className="info-row__value">{profil.niveau_acces || '—'}</span>
              </div>
            ) : null}

            <div className="info-row">
              <span className="info-row__label">Membre depuis</span>
              <span className="info-row__value">{formatDate(user?.date_creation)}</span>
            </div>
          </div>
        </Card>


        <Card>
          <form onSubmit={handleSubmit} noValidate encType="multipart/form-data">
            {globalError ? (
              <div className="profile-form-alert">
                <Alert variant="error" title="Enregistrement impossible">{globalError}</Alert>
              </div>
            ) : null}

            <div className="form-section">
              <h2 className="form-section__title">Informations personnelles</h2>
              <p className="form-section__hint">
                Ces informations sont utilisées pour votre compte et les échanges sur la plateforme.
              </p>

              <div className="form-grid">
                <Input label="Nom" name="nom" value={form.nom} onChange={handleChange} error={errors.nom} autoComplete="family-name" required />
                <Input label="Prénom" name="prenom" value={form.prenom} onChange={handleChange} error={errors.prenom} autoComplete="given-name" required />
                <Input
                  label="Adresse email"
                  name="email"
                  type="email"
                  icon="mail"
                  value={form.email}
                  onChange={handleChange}
                  error={errors.email}
                  autoComplete="email"
                  containerClassName="field--full"
                  hint={isStudent ? 'Adresse universitaire @usms.ac.ma. Un changement nécessite une vérification par code.' : undefined}
                  required
                />

                {role === 'etudiant' ? (
                  <>
                    <FiliereSelect name="id_filiere" value={form.id_filiere} onChange={handleChange} error={errors.id_filiere} current={profil} />
                  </>
                ) : null}

                {role === 'organisateur' ? (
                  <>
                    <Input label="Fonction" name="fonction" value={form.fonction} onChange={handleChange} error={errors.fonction} placeholder="Ex. Chargé de la vie associative" />
                    <Input label="Organisme" name="organisme" value={form.organisme} onChange={handleChange} error={errors.organisme} placeholder="Ex. Université EduLink" />
                  </>
                ) : null}

                {role === 'administrateur' ? (
                  <Input
                    label="Niveau d’accès"
                    name="niveau_acces"
                    value={form.niveau_acces}
                    onChange={handleChange}
                    error={errors.niveau_acces}
                    containerClassName="field--full"
                  />
                ) : null}
              </div>
            </div>

            <div className="form-section">
              <h2 className="form-section__title">Mot de passe</h2>
              <p className="form-section__hint">
                Laissez ces champs vides pour conserver votre mot de passe actuel. Le mot de passe actuel est requis pour toute modification.
              </p>

              <div className="form-grid">
                <Input
                  label="Mot de passe actuel"
                  name="current_password"
                  type="password"
                  icon="lock"
                  value={form.current_password}
                  onChange={handleChange}
                  error={errors.current_password}
                  autoComplete="current-password"
                  containerClassName="field--full"
                />
                <Input
                  label="Nouveau mot de passe"
                  name="password"
                  type="password"
                  icon="lock"
                  value={form.password}
                  onChange={handleChange}
                  error={errors.password}
                  autoComplete="new-password"
                  hint="8 caractères minimum"
                />
                <Input
                  label="Confirmation"
                  name="password_confirmation"
                  type="password"
                  icon="lock"
                  value={form.password_confirmation}
                  onChange={handleChange}
                  error={errors.password_confirmation}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div className="form-actions profile-form-actions">
              <Button variant="secondary" onClick={handleReset} disabled={saving}>Annuler</Button>
              <Button type="submit" icon="check" loading={saving}>Enregistrer les modifications</Button>
            </div>
          </form>
        </Card>
      </div>


      {isStudent ? (
        <>
          <Card className="profile-interests">
            <div className="card__header">
              <div>
                <h2 className="card__title">Centres d’intérêt</h2>
                <p className="card__subtitle">Sélectionnez les thèmes qui vous intéressent pour enrichir votre expérience.</p>
              </div>
            </div>
            <div className="card__body stack">
              {interestError ? <Alert variant="error">{interestError}</Alert> : null}
              <InterestSelector
                options={STUDENT_INTERESTS}
                selected={selectedInterests}
                onToggle={toggleInterest}
                disabled={savingInterests}
              />
              <div className="row row--end">
                <Button icon="check" loading={savingInterests} onClick={handleSaveInterests}>
                  Enregistrer mes centres d’intérêt
                </Button>
              </div>
            </div>
          </Card>

          <div className="profile-extra">
            <Card className="student-panel">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Mes clubs</h2>
                  <p className="card__subtitle">Vos adhésions et demandes en cours</p>
                </div>
                <Link to="/adhesions">Gérer</Link>
              </div>
              <div className="card__body">
                {myClubs.length === 0 ? (
                  <EmptyState icon="clubs" title="Aucun club pour le moment" description="Rejoignez un club depuis la liste des clubs du campus." />
                ) : (
                  <div className="student-list">
                    {myClubs.map((club) => {
                      const meta = statusMeta(club.adhesion_statut)
                      return (
                        <Link to={`/clubs/${club.id_club}`} className="student-list__item" key={club.id_club}>
                          <span className="student-list__body">
                            <strong>{club.nom}</strong>
                            <small>{club.membres_count} membre{club.membres_count > 1 ? 's' : ''}</small>
                          </span>
                          <Badge tone={meta.tone} dot>{meta.label}</Badge>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            </Card>

            <Card className="student-panel">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Activités récentes</h2>
                  <p className="card__subtitle">Vos dernières démarches</p>
                </div>
                <Link to="/participations">Historique</Link>
              </div>
              <div className="card__body">
                {activities.length === 0 ? (
                  <EmptyState icon="clock" title="Aucune activité" description="Vos demandes d’adhésion apparaîtront ici." />
                ) : (
                  <div className="activity-list">
                    {activities.map((activite) => {
                      const meta = statusMeta(activite.statut)
                      return (
                        <div className="activity-item" key={activite.id}>
                          <div className="activity-item__body">
                            <p className="activity-item__title">{activite.titre}</p>
                            <p className="activity-item__meta">
                              <span>{activite.club}</span>
                              <span className="activity-item__dot" aria-hidden="true" />
                              <span>{formatDateTime(activite.date)}</span>
                            </p>
                          </div>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}
