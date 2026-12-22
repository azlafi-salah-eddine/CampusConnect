import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import OtpInput from '../../components/OtpInput'
import AuthLayout from '../../layouts/AuthLayout'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { resendOtp, verifyEmail } from '../../services/authService'
import { maskEmail } from '../../utils/format'

const ANY_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function VerifyEmailPage() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const toast = useToast()
  const { updateUser } = useAuth()
  const role = state?.role === 'organisateur' ? 'organisateur' : 'etudiant'
  const [email, setEmail] = useState(state?.email || '')
  const [editingEmail, setEditingEmail] = useState(!state?.email)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState(state?.message || '')
  const [error, setError] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [pendingApproval, setPendingApproval] = useState(false)
  const [remaining, setRemaining] = useState(state?.resend_after || 0)

  useEffect(() => {
    if (remaining <= 0) return undefined

    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [remaining])

  const normalizedEmail = email.trim().toLowerCase()

  const validate = () => {
    const next = {}

    if (!normalizedEmail) {
      next.email = 'L’adresse e-mail est obligatoire.'
    } else if (!ANY_EMAIL.test(normalizedEmail)) {
      next.email = 'L’adresse e-mail n’est pas valide.'
    }

    if (code.length !== 6) {
      next.code = 'Le code doit contenir exactement 6 chiffres.'
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')

    if (!validate()) {
      if (email.trim() === '') setEditingEmail(true)
      setError('Vérifiez l’adresse email et saisissez les 6 chiffres du code.')
      return
    }

    setBusy(true)

    try {
      const result = await verifyEmail(normalizedEmail, code)
      const data = result.data || {}

      if (data.account_created && data.user) {
        updateUser(data.user)
        setSuccess(true)
        toast.success('Adresse vérifiée', result.message)
        window.setTimeout(() => navigate('/dashboard/etudiant', { replace: true }), 600)
        return
      }

      if (data.pending_approval) {
        setPendingApproval(true)
        setSuccess(true)
        toast.success('Adresse vérifiée', result.message)
        return
      }

      setSuccess(true)
      toast.success('Adresse vérifiée', result.message)
      window.setTimeout(() => navigate('/login', { replace: true }), 1200)
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError('')

    if (!normalizedEmail || !ANY_EMAIL.test(normalizedEmail)) {
      setEditingEmail(true)
      setErrors({ email: 'Saisissez d’abord votre adresse email.' })
      return
    }

    setBusy(true)
    setMessage('')

    try {
      const result = await resendOtp(normalizedEmail)
      setMessage(result.message)
      setRemaining(result.data?.resend_after || 60)
      setCode('')
      setErrors({})
      toast.success('Nouveau code envoyé', 'Consultez votre boîte universitaire.')
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
      if (err.status === 429 || err.status === 503) setRemaining(60)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout variant="centered" colorLogo>
      <div className="otp-hero">
        <span className="otp-hero__icon" aria-hidden="true">
          <Icon name="shield" size={22} />
        </span>
        <div>
          <p className="auth-card__eyebrow">
            {role === 'organisateur' ? 'Vérification de votre email' : 'Vérification universitaire'}
          </p>
          <h1 className="auth-card__title">Vérification de votre adresse e-mail</h1>
          <p className="auth-card__subtitle">
            {role === 'organisateur'
              ? 'Un code à six chiffres a été envoyé à votre adresse email. Après validation, votre demande sera transmise à l’administration.'
              : 'Un code à six chiffres a été envoyé à votre adresse universitaire. Il est valable 5 minutes.'}
          </p>
        </div>
      </div>

      {message ? (
        <Alert className="auth-alert" title="Vérification">
          {message}
        </Alert>
      ) : null}

      {success && pendingApproval ? (
        <Alert variant="success" className="auth-alert" title="Demande transmise">
          Votre adresse est vérifiée. Votre demande d’inscription organisateur est en attente de validation
          par l’administration. Vous recevrez un email dès qu’elle aura été traitée.
        </Alert>
      ) : success ? (
        <Alert variant="success" className="auth-alert" title="Adresse vérifiée">
          Votre adresse est confirmée. Redirection vers votre espace…
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="error" className="auth-alert" title="Vérification impossible">
          {error}
        </Alert>
      ) : null}

      {!pendingApproval ? (
      <form onSubmit={submit} className="stack" noValidate>
        {editingEmail ? (
          <Input
            label={role === 'etudiant' ? 'Adresse universitaire' : 'Adresse email'}
            type="email"
            name="email"
            autoComplete="email"
            icon="mail"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setErrors((current) => ({ ...current, email: undefined }))
            }}
            placeholder={role === 'etudiant' ? 'prenom.nom@usms.ac.ma' : 'prenom.nom@exemple.com'}
            hint={role === 'etudiant' ? 'Adresse @usms.ac.ma uniquement' : 'Adresse utilisée lors de votre inscription'}
            error={errors.email}
            disabled={busy || success}
            required
          />
        ) : (
          <div className="otp-destination">
            <div style={{ minWidth: 0 }}>
              <p className="otp-destination__label">Code envoyé à</p>
              <p className="otp-destination__email" title="Adresse partiellement masquée">
                {maskEmail(normalizedEmail)}
              </p>
            </div>
            <button
              type="button"
              className="otp-destination__edit"
              onClick={() => setEditingEmail(true)}
              disabled={busy || success}
            >
              Modifier
            </button>
          </div>
        )}

        <div className="otp-field">
          <p className="field__label">Code de vérification</p>
          <OtpInput
            value={code}
            onChange={(next) => {
              setCode(next)
              setErrors((current) => ({ ...current, code: undefined }))
            }}
            disabled={busy || success}
            error={Boolean(errors.code)}
            autoFocus={!editingEmail}
          />
          {errors.code ? (
            <p className="field__error">
              <Icon name="alert" size={13} />
              {errors.code}
            </p>
          ) : (
            <p className="field__hint">Saisissez les 6 chiffres reçus par e-mail.</p>
          )}
        </div>

        <Button type="submit" loading={busy} disabled={success || code.length !== 6} block size="lg">
          Vérifier mon adresse
        </Button>

        <div className="otp-resend">
          <span className="otp-resend__text">
            {remaining > 0
              ? `Vous pourrez demander un nouveau code dans ${remaining} s.`
              : 'Vous n’avez pas reçu le code ?'}
          </span>
          <button
            type="button"
            className="otp-resend__button"
            onClick={resend}
            disabled={busy || success || remaining > 0}
          >
            <Icon name="refresh" size={14} />
            Renvoyer le code
          </button>
        </div>
      </form>
      ) : null}

      <div className="auth-card__footer">
        <Link to="/login">Retour à la connexion</Link>
      </div>
    </AuthLayout>
  )
}
