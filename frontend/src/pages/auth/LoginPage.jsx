import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Input from '../../components/Input'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import AuthLayout from '../../layouts/AuthLayout'
import { dashboardPath } from '../../utils/constants'

export default function LoginPage() {
  const { user, login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from
  const returnTo = typeof from === 'string' && /^\/(?![\\/])/.test(from) ? from : null

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [globalError, setGlobalError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to={returnTo || dashboardPath(user.role)} replace />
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

    if (!form.email.trim()) {
      next.email = "L'adresse email est obligatoire."
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = "L'adresse email n'est pas valide."
    }

    if (!form.password) {
      next.password = 'Le mot de passe est obligatoire.'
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
      const currentUser = await login({
        email: form.email.trim(),
        password: form.password,
      })

      toast.success('Connexion réussie', `Bienvenue, ${currentUser.prenom}.`)

      navigate(returnTo || dashboardPath(currentUser.role), {
        replace: true,
      })
    } catch (error) {
      if (error.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/verify-email', {
          state: {
            email: error.data?.email,
            role: error.data?.role || 'etudiant',
            message: error.message,
          },
        })
        return
      }
      setErrors(error.errors || {})
      setGlobalError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="auth-card__top">
        <p className="auth-card__eyebrow">Bienvenue</p>
        <h2 className="auth-card__title">Connectez-vous à EduLink</h2>
        <p className="auth-card__subtitle">
          Accédez à votre espace étudiant, organisateur ou administrateur.
        </p>
      </div>

      {location.state?.message ? (
        <Alert variant="info" className="auth-alert">{location.state.message}</Alert>
      ) : null}

      {globalError ? (
        <Alert variant="error" className="auth-alert" title="Connexion impossible">
          {globalError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <div className="stack stack--sm">
          <Input
            label="Adresse email"
            name="email"
            type="email"
            icon="mail"
            autoComplete="email"
            placeholder="prenom.nom@universite.ma"
            value={form.email}
            onChange={handleChange}
            error={errors.email}
            required
          />

          <Input
            label="Mot de passe"
            name="password"
            type="password"
            icon="lock"
            autoComplete="current-password"
            placeholder="Votre mot de passe"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            required
          />
        </div>

        <div className="auth-form-meta">
          <Link to="/forgot-password">Mot de passe oublié ?</Link>
        </div>

        <div style={{ marginTop: 22 }}>
          <Button type="submit" block size="lg" loading={submitting}>
            Se connecter
          </Button>
        </div>
      </form>

      <div className="auth-card__footer">
        Nouveau sur EduLink ? <Link to="/register">Créer un compte</Link>
        <p><Link to="/verify-email">Vérifier mon adresse email</Link></p>
        <p><Link to="/">Retour à l’accueil</Link></p>
      </div>
    </AuthLayout>
  )
}
