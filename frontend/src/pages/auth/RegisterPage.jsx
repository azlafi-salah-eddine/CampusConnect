import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Input from '../../components/Input'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import AuthLayout from '../../layouts/AuthLayout'
import { dashboardPath } from '../../utils/constants'

const EMPTY_FORM = {
  nom: '',
  prenom: '',
  email: '',
  CNE: '',
  telephone: '',
  filiere: '',
  niveau: '',
  departement: '',
  password: '',
  password_confirmation: '',
}

export default function RegisterPage() {
  const { user, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [globalError, setGlobalError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={dashboardPath(user.role)} replace />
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

    if (!form.nom.trim()) next.nom = 'Le nom est obligatoire.'
    if (!form.prenom.trim()) next.prenom = 'Le prénom est obligatoire.'

    if (!form.email.trim()) {
      next.email = "L'adresse email est obligatoire."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "L'adresse email n'est pas valide."
    } else if (!/^[^@]+@usms\.ac\.ma$/i.test(form.email.trim())) {
      next.email = 'Veuillez utiliser votre adresse e-mail universitaire se terminant par @usms.ac.ma.'
    }

    if (!form.CNE.trim()) next.CNE = 'Le CNE est obligatoire.'
    if (!form.filiere.trim()) next.filiere = 'La filière est obligatoire.'
    if (!form.niveau.trim()) next.niveau = 'Le niveau est obligatoire.'
    if (!form.departement.trim()) next.departement = 'Le département est obligatoire.'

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
      const registration = await register({
        ...form,
        nom: form.nom.trim(),
        prenom: form.prenom.trim(),
        email: form.email.trim(),
        CNE: form.CNE.trim(),
        telephone: form.telephone.trim() || null,
        filiere: form.filiere.trim(),
        niveau: form.niveau.trim(),
        departement: form.departement.trim(),
      })

      toast.info('Vérification universitaire', registration.message)
      navigate('/verify-email', { replace: true, state: registration })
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
        <p className="auth-card__eyebrow">Inscription étudiant</p>
        <h2 className="auth-card__title">Créez votre compte EduLink</h2>
        <p className="auth-card__subtitle">
          Rejoignez la communauté de votre campus en quelques instants.
        </p>
      </div>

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
            placeholder="prenom.nom@usms.ac.ma"
            hint="Adresse universitaire @usms.ac.ma uniquement"
            value={form.email}
            onChange={handleChange}
            error={errors.email}
            containerClassName="field--full"
            required
          />

          <Input
            label="CNE"
            name="CNE"
            placeholder="Ex. 123456789"
            value={form.CNE}
            onChange={handleChange}
            error={errors.CNE}
            required
          />
          <Input
            label="Téléphone"
            name="telephone"
            type="tel"
            icon="phone"
            autoComplete="tel"
            placeholder="06 00 00 00 00"
            value={form.telephone}
            onChange={handleChange}
            error={errors.telephone}
            hint="Facultatif"
          />

          <Input
            label="Filière"
            name="filiere"
            placeholder="Ex. Génie informatique"
            value={form.filiere}
            onChange={handleChange}
            error={errors.filiere}
            required
          />
          <Input
            label="Niveau"
            name="niveau"
            placeholder="Ex. 3ème année"
            value={form.niveau}
            onChange={handleChange}
            error={errors.niveau}
            required
          />

          <Input
            label="Département"
            name="departement"
            placeholder="Ex. Informatique"
            value={form.departement}
            onChange={handleChange}
            error={errors.departement}
            containerClassName="field--full"
            required
          />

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
            Créer mon compte étudiant
          </Button>
        </div>
      </form>

      <div className="auth-card__footer">
        Déjà un compte ? <Link to="/login">Se connecter</Link>
      </div>
    </AuthLayout>
  )
}
