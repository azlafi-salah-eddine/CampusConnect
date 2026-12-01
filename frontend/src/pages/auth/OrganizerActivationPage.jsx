import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import LoadingSpinner from '../../components/LoadingSpinner'
import AuthLayout from '../../layouts/AuthLayout'
import useToast from '../../hooks/useToast'
import { activateOrganizer, checkOrganizerActivation } from '../../services/authService'
import { maskEmail } from '../../utils/format'

export default function OrganizerActivationPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const email = (searchParams.get('email') || '').trim().toLowerCase()
  const token = searchParams.get('token') || ''
  const [status, setStatus] = useState(email && token ? 'checking' : 'invalid')
  const [identity, setIdentity] = useState(null)
  const [error, setError] = useState(
    email && token ? '' : 'Ce lien d’activation est incomplet. Demandez un nouveau lien à l’administration.'
  )
  const [errors, setErrors] = useState({})
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true

    if (!email || !token) return undefined

    checkOrganizerActivation(email, token)
      .then((user) => {
        if (!active) return
        setIdentity(user)
        setStatus('ready')
      })
      .catch((err) => {
        if (!active) return
        setError(err.message)
        setStatus('invalid')
      })

    return () => {
      active = false
    }
  }, [email, token])

  const submit = async (event) => {
    event.preventDefault()
    setError('')

    const next = {}
    if (password.length < 8) next.password = 'Le mot de passe doit contenir au moins 8 caractères.'
    if (password !== confirmation) next.password_confirmation = 'La confirmation ne correspond pas.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setBusy(true)

    try {
      const result = await activateOrganizer({
        email,
        token,
        password,
        password_confirmation: confirmation,
      })
      setStatus('success')
      toast.success('Compte activé', result.message)
      window.setTimeout(() => navigate('/login', { replace: true }), 1600)
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
      if (err.errors?.token) setStatus('invalid')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout variant="centered">
      <div className="otp-hero">
        <span className="otp-hero__icon otp-hero__icon--cyan" aria-hidden="true">
          <Icon name="briefcase" size={22} />
        </span>
        <div>
          <p className="auth-card__eyebrow">Espace organisateur</p>
          <h1 className="auth-card__title">Activation de votre compte</h1>
          <p className="auth-card__subtitle">
            Définissez votre mot de passe pour accéder à votre espace organisateur EduLink.
          </p>
        </div>
      </div>

      {status === 'checking' ? <LoadingSpinner label="Vérification du lien d’activation…" /> : null}

      {error && status === 'invalid' ? (
        <Alert variant="error" className="auth-alert" title="Activation impossible">
          {error}
        </Alert>
      ) : null}

      {status === 'success' ? (
        <Alert variant="success" className="auth-alert" title="Compte activé">
          Votre compte organisateur est prêt. Redirection vers la page de connexion…
        </Alert>
      ) : null}

      {identity ? (
        <div className="otp-destination">
          <div style={{ minWidth: 0 }}>
            <p className="otp-destination__label">Compte à activer</p>
            <p className="otp-destination__email">{identity.nom_complet}</p>
            <p className="otp-destination__meta">{maskEmail(identity.email)}</p>
          </div>
          <Icon name="checkCircle" size={18} />
        </div>
      ) : null}

      {status === 'ready' ? (
        <form onSubmit={submit} className="stack" noValidate>
          {error ? (
            <Alert variant="error" title="Activation impossible">
              {error}
            </Alert>
          ) : null}

          <Input
            label="Mot de passe"
            name="password"
            type="password"
            icon="lock"
            autoComplete="new-password"
            placeholder="8 caractères minimum"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
              setErrors((current) => ({ ...current, password: undefined }))
            }}
            error={errors.password}
            disabled={busy}
            required
          />
          <Input
            label="Confirmer le mot de passe"
            name="password_confirmation"
            type="password"
            icon="lock"
            autoComplete="new-password"
            placeholder="Saisissez à nouveau le mot de passe"
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value)
              setErrors((current) => ({ ...current, password_confirmation: undefined }))
            }}
            error={errors.password_confirmation}
            disabled={busy}
            required
          />

          <ul className="password-rules">
            <li className={password.length >= 8 ? 'is-valid' : ''}>
              <Icon name={password.length >= 8 ? 'checkCircle' : 'info'} size={14} />
              Au moins 8 caractères
            </li>
            <li className={password && password === confirmation ? 'is-valid' : ''}>
              <Icon name={password && password === confirmation ? 'checkCircle' : 'info'} size={14} />
              Les deux mots de passe correspondent
            </li>
          </ul>

          <Button
            type="submit"
            loading={busy}
            disabled={password.length < 8 || password !== confirmation}
            block
            size="lg"
          >
            Activer mon compte
          </Button>
        </form>
      ) : null}

      <div className="auth-card__footer">
        <Link to="/login">Retour à la connexion</Link>
      </div>
    </AuthLayout>
  )
}
