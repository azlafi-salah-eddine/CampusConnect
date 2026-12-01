import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import OtpInput from '../../components/OtpInput'
import AuthLayout from '../../layouts/AuthLayout'
import useToast from '../../hooks/useToast'
import { forgotPassword, resetPassword, verifyResetOtp } from '../../services/authService'
import { maskEmail } from '../../utils/format'

const UNIVERSITY_EMAIL = /^[^@\s]+@usms\.ac\.ma$/i
const STEPS = ['Adresse e-mail', 'Code reçu', 'Nouveau mot de passe']

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState(0)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (remaining <= 0) return undefined

    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [remaining])

  const normalizedEmail = email.trim().toLowerCase()
  const stepIndex = step === 'email' ? 0 : step === 'code' ? 1 : 2

  const sendCode = async (isResend = false) => {
    setError('')
    setErrors({})

    if (!UNIVERSITY_EMAIL.test(normalizedEmail)) {
      setErrors({ email: 'Utilisez votre adresse universitaire se terminant par @usms.ac.ma.' })
      setStep('email')
      return
    }

    setBusy(true)

    try {
      const result = await forgotPassword(normalizedEmail)
      setNotice(result.message)
      setRemaining(result.data?.resend_after || 60)
      setCode('')
      setStep('code')

      if (isResend) {
        toast.success('Nouveau code envoyé', 'Consultez votre boîte universitaire.')
      } else {
        toast.info('Demande enregistrée', result.message)
      }
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
      if (!isResend) setStep('email')
      if (err.status === 503) setRemaining(0)
    } finally {
      setBusy(false)
    }
  }

  const verifyCode = async (event) => {
    event.preventDefault()
    setError('')

    if (code.length !== 6) {
      setErrors({ code: 'Saisissez les 6 chiffres du code reçu.' })
      return
    }

    setBusy(true)

    try {
      const result = await verifyResetOtp(normalizedEmail, code)
      setToken(result.data.reset_token)
      setErrors({})
      setNotice('Code vérifié. Choisissez maintenant un nouveau mot de passe.')
      setStep('password')
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
    } finally {
      setBusy(false)
    }
  }

  const submitPassword = async (event) => {
    event.preventDefault()
    setError('')

    const next = {}
    if (password.length < 8) next.password = 'Le mot de passe doit contenir au moins 8 caractères.'
    if (password !== confirmation) next.password_confirmation = 'La confirmation ne correspond pas.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setBusy(true)

    try {
      const result = await resetPassword({
        email: normalizedEmail,
        token,
        password,
        password_confirmation: confirmation,
      })
      setSuccess(true)
      setNotice(result.message)
      toast.success('Mot de passe réinitialisé', 'Vous pouvez vous connecter avec votre nouveau mot de passe.')
      window.setTimeout(() => navigate('/login', { replace: true }), 1800)
    } catch (err) {
      setError(err.message)
      setErrors(err.errors || {})
    } finally {
      setBusy(false)
    }
  }

  const restart = () => {
    setStep('email')
    setCode('')
    setToken('')
    setPassword('')
    setConfirmation('')
    setErrors({})
    setError('')
    setNotice('')
    setRemaining(0)
    setSuccess(false)
  }

  return (
    <AuthLayout variant="centered" wide colorLogo>
      <div className="otp-hero">
        <span className="otp-hero__icon otp-hero__icon--coral" aria-hidden="true">
          <Icon name="lock" size={22} />
        </span>
        <div>
          <p className="auth-card__eyebrow">Récupération de compte</p>
          <h1 className="auth-card__title">
            {step === 'email'
              ? 'Mot de passe oublié'
              : step === 'code'
                ? 'Vérification du code'
                : 'Nouveau mot de passe'}
          </h1>
          <p className="auth-card__subtitle">
            {step === 'email'
              ? 'Indiquez votre adresse universitaire pour recevoir un code de vérification.'
              : step === 'code'
                ? 'Saisissez le code à six chiffres reçu par e-mail. Il expire dans 5 minutes.'
                : 'Choisissez un nouveau mot de passe sécurisé pour votre compte étudiant.'}
          </p>
        </div>
      </div>

      <ol className="auth-steps" aria-label="Étapes de récupération">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={`auth-step ${index === stepIndex ? 'is-current' : ''} ${index < stepIndex ? 'is-done' : ''}`.trim()}
            aria-current={index === stepIndex ? 'step' : undefined}
          >
            <span className="auth-step__number">
              {index < stepIndex ? <Icon name="check" size={12} /> : index + 1}
            </span>
            <span className="auth-step__label">{label}</span>
          </li>
        ))}
      </ol>

      {notice && step !== 'password' ? (
        <Alert className="auth-alert" title="Récupération">
          {notice}
        </Alert>
      ) : null}

      {success ? (
        <Alert variant="success" className="auth-alert" title="Mot de passe réinitialisé">
          {notice} Redirection vers la page de connexion…
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="error" className="auth-alert" title="Action impossible">
          {error}
        </Alert>
      ) : null}

      {step === 'email' ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            sendCode(false)
          }}
          className="stack"
          noValidate
        >
          <Input
            label="Adresse universitaire"
            type="email"
            name="email"
            autoComplete="email"
            icon="mail"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setErrors((current) => ({ ...current, email: undefined }))
            }}
            placeholder="prenom.nom@usms.ac.ma"
            hint="Adresse @usms.ac.ma uniquement"
            error={errors.email}
            disabled={busy}
            required
          />

          <Button type="submit" loading={busy} block size="lg">
            Envoyer le code de vérification
          </Button>

          <p className="auth-security-note">
            <Icon name="info" size={14} />
            Pour votre sécurité, la réponse est identique que l’adresse existe ou non.
          </p>
        </form>
      ) : null}

      {step === 'code' ? (
        <form onSubmit={verifyCode} className="stack" noValidate>
          <div className="otp-destination">
            <div style={{ minWidth: 0 }}>
              <p className="otp-destination__label">Code envoyé à</p>
              <p className="otp-destination__email" title="Adresse partiellement masquée">
                {maskEmail(normalizedEmail)}
              </p>
            </div>
            <button type="button" className="otp-destination__edit" onClick={restart} disabled={busy}>
              Modifier
            </button>
          </div>

          <div className="otp-field">
            <p className="field__label">Code de récupération</p>
            <OtpInput
              value={code}
              onChange={(next) => {
                setCode(next)
                setErrors((current) => ({ ...current, code: undefined }))
              }}
              disabled={busy}
              error={Boolean(errors.code)}
            />
            {errors.code ? (
              <p className="field__error">
                <Icon name="alert" size={13} />
                {errors.code}
              </p>
            ) : (
              <p className="field__hint">Le code est valable 5 minutes et à usage unique.</p>
            )}
          </div>

          <Button type="submit" loading={busy} disabled={code.length !== 6} block size="lg">
            Vérifier le code
          </Button>

          <div className="otp-resend">
            <span className="otp-resend__text">
              {remaining > 0
                ? `Nouveau code disponible dans ${remaining} s.`
                : 'Le code n’est pas arrivé ?'}
            </span>
            <button
              type="button"
              className="otp-resend__button"
              onClick={() => sendCode(true)}
              disabled={busy || remaining > 0}
            >
              <Icon name="refresh" size={14} />
              Renvoyer le code
            </button>
          </div>
        </form>
      ) : null}


      {step === 'password' ? (
        <form onSubmit={submitPassword} className="stack" noValidate>
          <div className="otp-destination">
            <div style={{ minWidth: 0 }}>
              <p className="otp-destination__label">Compte concerné</p>
              <p className="otp-destination__email" title="Adresse partiellement masquée">
                {maskEmail(normalizedEmail)}
              </p>
            </div>
            <button type="button" className="otp-destination__edit" onClick={restart} disabled={busy}>
              Changer
            </button>
          </div>

          <Input
            label="Nouveau mot de passe"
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
            disabled={busy || success}
            required
          />

          <Input
            label="Confirmer le nouveau mot de passe"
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
            disabled={busy || success}
            required
          />

          <ul className="password-rules" aria-label="Règles du mot de passe">
            <li className={password.length >= 8 ? 'is-valid' : ''}>
              <Icon name={password.length >= 8 ? 'checkCircle' : 'info'} size={14} />
              Au moins 8 caractères
            </li>
            <li className={password && password === confirmation ? 'is-valid' : ''}>
              <Icon
                name={password && password === confirmation ? 'checkCircle' : 'info'}
                size={14}
              />
              Les deux mots de passe correspondent
            </li>
          </ul>

          <Button
            type="submit"
            loading={busy}
            disabled={success || password.length < 8 || password !== confirmation}
            block
            size="lg"
          >
            Réinitialiser mon mot de passe
          </Button>

          <p className="auth-security-note">
            <Icon name="shield" size={14} />
            Après validation, l’ancien mot de passe et l’autorisation de réinitialisation ne
            fonctionneront plus.
          </p>
        </form>
      ) : null}

      <div className="auth-card__footer">
        <Link to="/login">Retour à la connexion</Link>
        {step !== 'email' ? (
          <p>
            <button type="button" className="link-button" onClick={restart} disabled={busy}>
              Recommencer la procédure
            </button>
          </p>
        ) : (
          <p>
            Pas encore de compte ? <Link to="/register">Créer un compte étudiant</Link>
          </p>
        )}
      </div>
    </AuthLayout>
  )
}
