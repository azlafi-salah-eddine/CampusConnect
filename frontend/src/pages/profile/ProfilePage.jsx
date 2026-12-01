import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import PageHeader from '../../components/PageHeader'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { updateProfile } from '../../services/profileService'
import { ROLE_LABELS } from '../../utils/constants'
import { formatDate } from '../../utils/format'

function buildForm(user) {
  const profil = user?.profil || {}

  return {
    nom: user?.nom || '',
    prenom: user?.prenom || '',
    email: user?.email || '',
    telephone: user?.telephone || '',
    CNE: profil.CNE || '',
    filiere: profil.filiere || '',
    niveau: profil.niveau || '',
    departement: profil.departement || '',
    fonction: profil.fonction || '',
    organisme: profil.organisme || '',
    niveau_acces: profil.niveau_acces || '',
    current_password: '',
    password: '',
    password_confirmation: '',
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

  const role = user?.role
  const profil = user?.profil || {}

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))

    if (errors[name]) {
      setErrors((current) => {
        const next = { ...current }
        delete next[name]

        return next
      })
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
    setErrors((current) => {
      const next = { ...current }
      delete next.photo

      return next
    })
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

    if (role === 'etudiant' && !form.CNE.trim()) {
      next.CNE = 'Le CNE est obligatoire.'
    }

    if (form.password) {
      if (form.password.length < 8) {
        next.password = 'Le nouveau mot de passe doit contenir au moins 8 caractères.'
      }

      if (!form.current_password) {
        next.current_password = 'Le mot de passe actuel est obligatoire.'
      }

      if (form.password !== form.password_confirmation) {
        next.password_confirmation = 'La confirmation ne correspond pas.'
      }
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
      payload.append('telephone', form.telephone.trim())

      if (role === 'etudiant') {
        payload.append('CNE', form.CNE.trim())
        payload.append('filiere', form.filiere.trim())
        payload.append('niveau', form.niveau.trim())
        payload.append('departement', form.departement.trim())
      }

      if (role === 'organisateur') {
        payload.append('fonction', form.fonction.trim())
        payload.append('organisme', form.organisme.trim())
      }

      if (role === 'administrateur') {
        payload.append('niveau_acces', form.niveau_acces.trim())
      }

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
        navigate('/verify-email', { replace: true, state: updatedUser })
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

  return (
    <div>
      <PageHeader
        eyebrow="Compte"
        title="Mon profil"
        subtitle="Mettez à jour vos informations personnelles, votre photo et votre mot de passe."
      />

      <div className="profile-layout">
        <Card className="profile-summary">
          <div className="profile-summary__avatar-wrap">
            <Avatar
              src={photoPreview || (removePhoto ? null : user?.photo_profil)}
              name={user?.nom_complet}
              size="xl"
            />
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

          {errors.photo ? (
            <p className="field__error" style={{ justifyContent: 'center', marginTop: 10 }}>
              {errors.photo}
            </p>
          ) : null}

          <div className="row" style={{ justifyContent: 'center', marginTop: 14 }}>
            <Button
              size="sm"
              variant="secondary"
              icon="camera"
              onClick={() => fileInputRef.current?.click()}
            >
              Changer la photo
            </Button>

            {removePhoto ? (
              <Badge tone="coral">Suppression après enregistrement</Badge>
            ) : user?.photo_profil || photoFile ? (
              <Button size="sm" variant="ghost" icon="trash" onClick={handleRemovePhoto}>
                Retirer
              </Button>
            ) : null}
          </div>

          <div className="profile-summary__meta">
            <div className="info-row">
              <span className="info-row__label">Membre depuis</span>
              <span className="info-row__value">{formatDate(user?.date_creation)}</span>
            </div>

            {role === 'etudiant' ? (
              <>
                <div className="info-row">
                  <span className="info-row__label">CNE</span>
                  <span className="info-row__value">{profil.CNE || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Filière</span>
                  <span className="info-row__value">{profil.filiere || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Niveau</span>
                  <span className="info-row__value">{profil.niveau || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Département</span>
                  <span className="info-row__value">{profil.departement || '—'}</span>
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
          </div>

          <p className="profile-note">
            Le rôle lié à votre compte ne peut pas être modifié depuis cette page. Contactez
            l’administration si une correction est nécessaire.
          </p>
        </Card>

        <Card>
          <form onSubmit={handleSubmit} noValidate encType="multipart/form-data">
            {globalError ? (
              <div style={{ padding: '18px 22px 0' }}>
                <Alert variant="error" title="Enregistrement impossible">
                  {globalError}
                </Alert>
              </div>
            ) : null}

            <div className="form-section">
              <h2 className="form-section__title">Informations personnelles</h2>
              <p className="form-section__hint">
                Ces informations sont visibles par les responsables des clubs et l’administration.
              </p>

              <div className="form-grid">
                <Input
                  label="Nom"
                  name="nom"
                  value={form.nom}
                  onChange={handleChange}
                  error={errors.nom}
                  autoComplete="family-name"
                  required
                />
                <Input
                  label="Prénom"
                  name="prenom"
                  value={form.prenom}
                  onChange={handleChange}
                  error={errors.prenom}
                  autoComplete="given-name"
                  required
                />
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
                  required
                />
                <Input
                  label="Téléphone"
                  name="telephone"
                  type="tel"
                  icon="phone"
                  value={form.telephone}
                  onChange={handleChange}
                  error={errors.telephone}
                  autoComplete="tel"
                  hint="Facultatif"
                  containerClassName="field--full"
                />

                {role === 'etudiant' ? (
                  <>
                    <Input
                      label="CNE"
                      name="CNE"
                      value={form.CNE}
                      onChange={handleChange}
                      error={errors.CNE}
                      required
                    />
                    <Input
                      label="Filière"
                      name="filiere"
                      value={form.filiere}
                      onChange={handleChange}
                      error={errors.filiere}
                      placeholder="Ex. Génie informatique"
                    />
                    <Input
                      label="Niveau"
                      name="niveau"
                      value={form.niveau}
                      onChange={handleChange}
                      error={errors.niveau}
                      placeholder="Ex. 3ème année"
                    />
                    <Input
                      label="Département"
                      name="departement"
                      value={form.departement}
                      onChange={handleChange}
                      error={errors.departement}
                      placeholder="Ex. Informatique"
                    />
                  </>
                ) : null}

                {role === 'organisateur' ? (
                  <>
                    <Input
                      label="Fonction"
                      name="fonction"
                      value={form.fonction}
                      onChange={handleChange}
                      error={errors.fonction}
                      placeholder="Ex. Chargé de la vie associative"
                    />
                    <Input
                      label="Organisme"
                      name="organisme"
                      value={form.organisme}
                      onChange={handleChange}
                      error={errors.organisme}
                      placeholder="Ex. Université EduLink"
                    />
                  </>
                ) : null}

                {role === 'administrateur' ? (
                  <Input
                    label="Niveau d’accès"
                    name="niveau_acces"
                    value={form.niveau_acces}
                    onChange={handleChange}
                    error={errors.niveau_acces}
                    hint="Selon les permissions accordées à votre compte"
                    containerClassName="field--full"
                  />
                ) : null}
              </div>
            </div>

            <div className="form-section">
              <h2 className="form-section__title">Sécurité</h2>
              <p className="form-section__hint">
                Le mot de passe actuel est requis pour changer de mot de passe ou d’adresse universitaire.
                Une nouvelle adresse étudiante doit se terminer par @usms.ac.ma et sera vérifiée par code.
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

            <div className="form-actions" style={{ padding: '0 22px 22px' }}>
              <Button variant="secondary" onClick={handleReset} disabled={saving}>
                Annuler
              </Button>
              <Button type="submit" icon="check" loading={saving}>
                Enregistrer les modifications
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
