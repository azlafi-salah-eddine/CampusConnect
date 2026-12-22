import { useEffect, useState } from 'react'
import Alert from './Alert'
import Button from './Button'
import InterestSelector from './InterestSelector'
import LoadingSpinner from './LoadingSpinner'
import Modal from './Modal'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'
import { getInterests, saveInterests, skipInterests } from '../services/interestService'

export default function StudentOnboarding() {
  const { user, updateUser } = useAuth()
  const toast = useToast()
  const [options, setOptions] = useState([])
  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)

  const open = user?.role === 'etudiant' && user?.profil?.needs_interests_prompt === true

  useEffect(() => {
    if (!open) return undefined
    let active = true
    setLoading(true)
    setError('')

    getInterests()
      .then((data) => {
        if (!active) return
        setOptions(data.available || [])
        setSelected(data.selected || [])
      })
      .catch((err) => {
        if (active) setError(err.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [open])

  if (!open) return null

  const toggle = (value) => {
    setSelected((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]))
  }

  const handleSave = async () => {
    if (selected.length === 0) return
    setBusy('save')
    setError('')

    try {
      const data = await saveInterests(selected)
      if (data.user) updateUser(data.user)
      toast.success('Centres d’intérêt enregistrés', 'Ils sont désormais associés à votre profil.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  const handleSkip = async () => {
    setBusy('skip')
    setError('')

    try {
      const data = await skipInterests()
      if (data.user) updateUser(data.user)
      toast.info('Plus tard', data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open
      onClose={() => {}}
      dismissible={false}
      size="lg"
      title="Bienvenue sur EduLink !"
      subtitle="Qu’est-ce qui vous intéresse ? Sélectionnez un ou plusieurs thèmes pour personnaliser votre expérience."
      footer={
        <div className="onboarding-actions">
          <Button variant="ghost" onClick={handleSkip} disabled={Boolean(busy)}>
            {busy === 'skip' ? 'Passage…' : 'Passer pour l’instant'}
          </Button>
          <Button
            icon="check"
            onClick={handleSave}
            loading={busy === 'save'}
            disabled={Boolean(busy) || loading || selected.length === 0}
          >
            {selected.length > 0 ? `Enregistrer mes intérêts (${selected.length})` : 'Enregistrer mes intérêts'}
          </Button>
        </div>
      }
    >
      {error ? <Alert variant="error" title="Action impossible">{error}</Alert> : null}
      {loading ? (
        <LoadingSpinner label="Chargement des centres d’intérêt…" />
      ) : (
        <InterestSelector options={options} selected={selected} onToggle={toggle} disabled={Boolean(busy)} />
      )}
      <p className="onboarding-note">
        Ce choix est facultatif et ne s’affiche qu’une seule fois. Vous pourrez le modifier à tout moment depuis votre profil.
      </p>
    </Modal>
  )
}
