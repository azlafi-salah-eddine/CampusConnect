import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import FiliereSelect from '../../components/FiliereSelect'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import AuthLayout from '../../layouts/AuthLayout'
import { dashboardPath } from '../../utils/constants'

const EMPTY_STUDENT = {
  nom: '',
  prenom: '',
  email: '',
  id_filiere: '',
  password: '',
  password_confirmation: '',
}

const EMPTY_ORGANIZER = {
  nom: '',
  prenom: '',
  email: '',
  fonction: '',
  organisme: '',
  password: '',
  password_confirmation: '',
}

const ROLES = [
  { value: 'etudiant', icon: 'graduation', label: 'Étudiant', hint: 'Découvrir les clubs et les événements' },
  { value: 'organisateur', icon: 'briefcase', label: 'Organisateur', hint: 'Proposer des activités après validation' },
]

export default function RegisterPage() {
  const { user, register, registerOrganizer } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [role, setRole] = useState('etudiant')
  const [form, setForm] = useState(EMPTY_STUDENT)
  const [errors, setErrors] = useState({})
  const [globalError, setGlobalError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={dashboardPath(user.role)} replace />
  }

  const switchRole = (next) => {
    if (next === role) return
    setRole(next)
    setForm(next === 'etudiant' ? EMPTY_STUDENT : EMPTY_ORGANIZER)
    setErrors({})
    setGlobalError('')
  }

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

    if (globalError) setGlobalError('')
  }

  const validate = () => {
    const next = {}
    const email = form.email.trim()

    if (!form.nom.trim()) next.nom = 'Le nom est obligatoire.'
    if (!form.prenom.trim()) next.prenom = 'Le prénom est obligatoire.'

    if (!email) {
      next.email = "L'adresse email est obligatoire."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "L'adresse email n'est pas valide."
    } else if (role === 'etudiant' && !/^[^@]+@usms\.ac\.ma$/i.test(email)) {
      next.email = 'Veuillez utiliser votre adresse e-mail universitaire se terminant par @usms.ac.ma.'
    }

    if (role === 'etudiant') {
      if (!String(form.id_filiere).trim()) next.id_filiere = 'La filière est obligatoire.'
    } else {
      if (form.fonction.trim().length > 150) next.fonction = 'La fonction ne doit pas dépasser 150 caractères.'
      if (form.organisme.trim().length > 150) next.organisme = 'L’organisme ne doit pas dépasser 150 caractères.'
    }

    if (!form.password) {
      next.password = 'Le mot de passe est obligatoire.'
    } else if (form.password.length < 8) {
      next.password = 'Le mot de passe doit contenir au moins 8 caractères.'
    }

    if (!form.password_confirmation) {
      next.password_confirmation = 'La confirmation du mot de passe est obligatoire.'
    } else if (form.password !== form.password_confirmation) {
      next.password_confirmation = 'La confirmation ne correspond pas au mot de passe.'
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setGlobalError('')

    if (!validate()) return
    setSubmitting(true)

    try {
      const registration = role === 'etudiant'
        ? await register({
            ...form,
            nom: form.nom.trim(),
            prenom: form.prenom.trim(),
            email: form.email.trim(),
            id_filiere: Number(form.id_filiere),
          })
        : await registerOrganizer({
            nom: form.nom.trim(),
            prenom: form.prenom.trim(),
            email: form.email.trim(),
            fonction: form.fonction.trim(),
            organisme: form.organisme.trim(),
            password: form.password,
            password_confirmation: form.password_confirmation,
          })

      toast.info('Vérification par code', registration.message)
      navigate('/verify-email', { replace: true, state: { ...registration, role } })
    } catch (error) {
      setErrors(error.errors || {})
      setGlobalError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout wide>
      <div className="auth-card__top">
        <p className="auth-card__eyebrow">Créer un compte</p>
        <h2 className="auth-card__title">Rejoignez EduLink</h2>
        <p className="auth-card__subtitle">
          Choisissez votre profil, puis vérifiez votre adresse email pour continuer.
        </p>
      </div>

      <div className="auth-role-switch" role="tablist" aria-label="Type de compte">
        {ROLES.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={role === item.value}
            className={`auth-role ${role === item.value ? 'is-active' : ''}`.trim()}
            onClick={() => switchRole(item.value)}
          >
            <span className="auth-role__icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span>
            <span>
              <strong>{item.label}</strong>
              <small>{item.hint}</small>
            </span>
          </button>
        ))}
      </div>

      {role === 'organisateur' ? (
        <Alert variant="info" className="auth-alert" title="Validation par l’administration">
          Après vérification de votre email, votre demande sera examinée par un administrateur.
          Vous ne pourrez accéder à l’espace organisateur qu’après son acceptation.
        </Alert>
      ) : null}

      {globalError ? (
        <Alert variant="error" className="auth-alert" title="Inscription impossible">
          {globalError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="auth-form-grid">
          <Input
            label="Nom"
            name="nom"
            autoComplete="family-name"
            placeholder="Votre nom"
            value={form.nom}
            onChange={handleChange}
            error={errors.nom}
            required
          />
          <Input
            label="Prénom"
            name="prenom"
            autoComplete="given-name"
            placeholder="Votre prénom"
            value={form.prenom}
            onChange={handleChange}
            error={errors.prenom}
            required
          />

          <Input
            label="Adresse email"
            name="email"
            type="email"
            icon="mail"
            autoComplete="email"
            placeholder={role === 'etudiant' ? 'prenom.nom@usms.ac.ma' : 'prenom.nom@exemple.com'}
            hint={role === 'etudiant' ? 'Adresse universitaire @usms.ac.ma uniquement' : 'Une confirmation sera envoyée à cette adresse'}
            value={form.email}
            onChange={handleChange}
            error={errors.email}
            containerClassName="field--full"
            required
          />

          {role === 'etudiant' ? (
            <>
              <FiliereSelect name="id_filiere" value={form.id_filiere} onChange={handleChange} error={errors.id_filiere} required />
            </>
          ) : (
            <>
              <Input
                label="Fonction"
                name="fonction"
                placeholder="Ex. Chargé de la vie associative"
                value={form.fonction}
                onChange={handleChange}
                error={errors.fonction}
              />
              <Input
                label="Organisme"
                name="organisme"
                placeholder="Ex. Université ou association"
                value={form.organisme}
                onChange={handleChange}
                error={errors.organisme}
              />
            </>
          )}

          <Input
            label="Mot de passe"
            name="password"
            type="password"
            icon="lock"
            autoComplete="new-password"
            placeholder="8 caractères minimum"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            required
          />
          <Input
            label="Confirmation"
            name="password_confirmation"
            type="password"
            icon="lock"
            autoComplete="new-password"
            placeholder="Confirmez le mot de passe"
            value={form.password_confirmation}
            onChange={handleChange}
            error={errors.password_confirmation}
            required
          />
        </div>

        <div style={{ marginTop: 22 }}>
          <Button type="submit" block size="lg" loading={submitting}>
            {role === 'etudiant' ? 'Créer mon compte étudiant' : 'Envoyer ma demande organisateur'}
          </Button>
        </div>
      </form>

      <div className="auth-card__footer">
        Déjà un compte ? <Link to="/login">Se connecter</Link>
      </div>
    </AuthLayout>
  )
}
