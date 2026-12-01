import { useCallback, useEffect, useState } from 'react'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import DataTable from '../../components/DataTable'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import LoadingSpinner from '../../components/LoadingSpinner'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Select from '../../components/Select'
import useAuth from '../../hooks/useAuth'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import useToast from '../../hooks/useToast'
import {
  activateUser,
  createOrganizer,
  deactivateUser,
  getUser,
  listUsers,
  resendOrganizerActivation,
  updateUser,
} from '../../services/adminUserService'
import { formatDate } from '../../utils/format'

const EMPTY_FILTERS = { q: '', role: '', statut: '', verification: '', page: 1, per_page: 10 }
const EMPTY_ORGANIZER = { nom: '', prenom: '', email: '', telephone: '', fonction: '', organisme: '' }

const ROLE_TONES = { etudiant: 'blue', organisateur: 'cyan', administrateur: 'navy' }
const VERIFICATION_TONES = { verifiee: 'cyan', en_attente: 'coral', non_requise: 'muted' }

const ROLE_OPTIONS = [
  { value: 'etudiant', label: 'Étudiants' },
  { value: 'organisateur', label: 'Organisateurs' },
  { value: 'administrateur', label: 'Administrateurs' },
]

const STATUS_OPTIONS = [
  { value: 'actif', label: 'Comptes actifs' },
  { value: 'desactive', label: 'Comptes désactivés' },
]

const VERIFICATION_OPTIONS = [
  { value: 'verifie', label: 'Adresse vérifiée' },
  { value: 'en_attente', label: 'Vérification en attente' },
  { value: 'non_requise', label: 'Vérification non requise' },
]

function editFormFrom(user) {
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
  }
}

function secondaryStatus(user) {
  if (user.role === 'etudiant') return user.email_verification
  if (user.role === 'organisateur') return user.organizer_activation
  return null
}

function buildEditPayload(form, role) {
  const base = {
    nom: form.nom.trim(),
    prenom: form.prenom.trim(),
    email: form.email.trim().toLowerCase(),
    telephone: form.telephone.trim() || null,
  }

  if (role === 'etudiant') {
    return {
      ...base,
      CNE: form.CNE.trim(),
      filiere: form.filiere.trim() || null,
      niveau: form.niveau.trim() || null,
      departement: form.departement.trim() || null,
    }
  }

  if (role === 'organisateur') {
    return { ...base, fonction: form.fonction.trim() || null, organisme: form.organisme.trim() || null }
  }

  return { ...base, niveau_acces: form.niveau_acces.trim() || null }
}

export default function UserManagementPage() {
  const { user: currentUser } = useAuth()
  const toast = useToast()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const debouncedQuery = useDebouncedValue(filters.q, 350)
  const [users, setUsers] = useState([])
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, per_page: 10, total: 0, from: null, to: null })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState(editFormFrom(null))
  const [editErrors, setEditErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState(EMPTY_ORGANIZER)
  const [createErrors, setCreateErrors] = useState({})
  const [creating, setCreating] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [activationBusy, setActivationBusy] = useState(null)

  const { role, statut, verification, page, per_page } = filters

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const data = await listUsers({
        q: debouncedQuery || undefined,
        role: role || undefined,
        statut: statut || undefined,
        verification: verification || undefined,
        page,
        per_page,
      })
      setUsers(data.users)
      setMeta(data.meta)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [debouncedQuery, role, statut, verification, page, per_page])

  // Chargement asynchrone piloté par les filtres, hors rendu synchrone de l'effet.
  useEffect(() => {
    const timer = window.setTimeout(load, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }))
  }

  const changePage = (nextPage) => {
    setFilters((current) => ({ ...current, page: nextPage }))
  }

  const resetFilters = () => setFilters(EMPTY_FILTERS)

  const openDetail = async (user) => {
    setDetail(user)
    setDetailLoading(true)

    try {
      setDetail(await getUser(user.id_utilisateur))
    } catch (err) {
      toast.error('Détails indisponibles', err.message)
    } finally {
      setDetailLoading(false)
    }
  }

  const openEdit = (user) => {
    setDetail(null)
    setEditTarget(user)
    setEditForm(editFormFrom(user))
    setEditErrors({})
  }

  const handleEditChange = (event) => {
    const { name, value } = event.target
    setEditForm((current) => ({ ...current, [name]: value }))
    if (editErrors[name]) {
      setEditErrors((current) => {
        const next = { ...current }
        delete next[name]
        return next
      })
    }
  }

  const submitEdit = async (event) => {
    event.preventDefault()
    if (!editTarget) return

    setSaving(true)
    setEditErrors({})

    try {
      const result = await updateUser(editTarget.id_utilisateur, buildEditPayload(editForm, editTarget.role))
      toast.success('Utilisateur mis à jour', result.message)
      if (result.data?.verification_required && result.data?.mail_sent === false) {
        toast.error('Code non envoyé', 'L’adresse a changé mais l’e-mail de vérification a échoué.')
      }
      setEditTarget(null)
      setDetail((current) => (current?.id_utilisateur === editTarget.id_utilisateur ? result.data.user : current))
      load()
    } catch (err) {
      setEditErrors(err.errors || {})
      toast.error('Modification impossible', err.message)
    } finally {
      setSaving(false)
    }
  }


  const openCreate = () => {
    setCreateForm(EMPTY_ORGANIZER)
    setCreateErrors({})
    setCreateOpen(true)
  }

  const handleCreateChange = (event) => {
    const { name, value } = event.target
    setCreateForm((current) => ({ ...current, [name]: value }))
    if (createErrors[name]) {
      setCreateErrors((current) => {
        const next = { ...current }
        delete next[name]
        return next
      })
    }
  }

  const submitCreate = async (event) => {
    event.preventDefault()
    setCreating(true)
    setCreateErrors({})

    try {
      const result = await createOrganizer({
        ...createForm,
        email: createForm.email.trim().toLowerCase(),
        telephone: createForm.telephone.trim() || null,
      })

      if (result.data?.mail_sent) {
        toast.success('Organisateur créé', result.message)
      } else {
        toast.error('Lien non envoyé', result.message)
      }

      setCreateOpen(false)
      load()
    } catch (err) {
      setCreateErrors(err.errors || {})
      toast.error('Création impossible', err.message)
    } finally {
      setCreating(false)
    }
  }

  const confirmStatusChange = async () => {
    if (!confirm) return

    setConfirmBusy(true)

    try {
      const result =
        confirm.type === 'deactivate'
          ? await deactivateUser(confirm.user.id_utilisateur)
          : await activateUser(confirm.user.id_utilisateur)

      toast.success(confirm.type === 'deactivate' ? 'Compte désactivé' : 'Compte activé', result.message)
      setConfirm(null)
      setDetail((current) =>
        current?.id_utilisateur === result.data.user.id_utilisateur ? result.data.user : current
      )
      load()
    } catch (err) {
      toast.error('Action impossible', err.message)
    } finally {
      setConfirmBusy(false)
    }
  }

  const handleResendActivation = async (user) => {
    setActivationBusy(user.id_utilisateur)

    try {
      const result = await resendOrganizerActivation(user.id_utilisateur)
      toast.success('Activation renvoyée', result.message)
      setDetail((current) =>
        current?.id_utilisateur === result.data.user.id_utilisateur ? result.data.user : current
      )
      load()
    } catch (err) {
      toast.error('Envoi impossible', err.message)
    } finally {
      setActivationBusy(null)
    }
  }

  const columns = [
    {
      key: 'nom_complet',
      label: 'Nom complet',
      render: (row) => (
        <div className="data-table__main">
          <Avatar user={row} size="sm" />
          <div>
            <button type="button" className="data-table__name table-link" onClick={() => openDetail(row)}>
              {row.nom_complet}
            </button>
            <p className="data-table__meta">#{row.id_utilisateur}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'email',
      width: '20%',
      label: 'Adresse e-mail',
    },
    {
      key: 'role',
      width: '12%',
      label: 'Rôle',
      render: (row) => <Badge tone={ROLE_TONES[row.role]}>{row.role_label}</Badge>,
    },
    {
      key: 'statut',
      label: 'Statut du compte',
      render: (row) => {
        const secondary = secondaryStatus(row)

        return (
          <div className="user-status-cell">
            <Badge tone={row.statut === 'actif' ? 'cyan' : 'coral'} dot>
              {row.statut_label}
            </Badge>
            {secondary ? (
              <Badge tone={VERIFICATION_TONES[secondary.status] || 'muted'}>{secondary.label}</Badge>
            ) : null}
          </div>
        )
      },
    },
    {
      key: 'date_creation',
      width: '12%',
      label: 'Date de création',
      render: (row) => <span className="mono">{formatDate(row.date_creation)}</span>,
    },
    {
      key: 'actions',
      width: '26%',
      label: 'Actions',
      render: (row) => {
        const isSelf = Number(row.id_utilisateur) === Number(currentUser?.id_utilisateur)
        const pendingActivation =
          row.role === 'organisateur' &&
          ['en_attente', 'expiree'].includes(row.organizer_activation?.status)

        return (
          <div className="data-table__actions">
            <Button variant="ghost" size="sm" icon="eye" onClick={() => openDetail(row)}>
              Détails
            </Button>
            <Button variant="ghost" size="sm" icon="edit" onClick={() => openEdit(row)}>
              Modifier
            </Button>
            {row.statut === 'actif' ? (
              <Button
                variant="danger"
                size="sm"
                icon="xCircle"
                disabled={isSelf}
                title={isSelf ? 'Vous ne pouvez pas désactiver votre propre compte.' : undefined}
                onClick={() => setConfirm({ type: 'deactivate', user: row })}
              >
                Désactiver
              </Button>
            ) : (
              <Button
                variant="soft"
                size="sm"
                icon="checkCircle"
                onClick={() => setConfirm({ type: 'activate', user: row })}
              >
                Activer
              </Button>
            )}
            {pendingActivation ? (
              <Button
                variant="ghost"
                size="sm"
                icon="mail"
                loading={activationBusy === row.id_utilisateur}
                onClick={() => handleResendActivation(row)}
              >
                Renvoyer
              </Button>
            ) : null}
          </div>
        )
      },
    },
  ]


  return (
    <div className="stack">
      <PageHeader
        eyebrow="Administration"
        title="Gestion des utilisateurs"
        subtitle="Consultez, recherchez et gérez les comptes étudiants, organisateurs et administrateurs."
        actions={
          <Button icon="plus" onClick={openCreate}>
            Créer un organisateur
          </Button>
        }
      />

      {error ? (
        <Alert variant="error" title="Chargement impossible">
          {error}
        </Alert>
      ) : null}

      <Card>
        <div className="toolbar" role="group" aria-label="Recherche et filtres des utilisateurs">
          <div className="toolbar__left">
            <div className="search-field">
              <Icon name="search" size={17} />
              <input
                className="input"
                type="search"
                placeholder="Rechercher par nom ou e-mail…"
                value={filters.q}
                onChange={(event) => updateFilter('q', event.target.value)}
                aria-label="Rechercher un utilisateur"
              />
            </div>

            <Select
              aria-label="Filtrer par rôle"
              value={filters.role}
              onChange={(event) => updateFilter('role', event.target.value)}
              options={ROLE_OPTIONS}
              placeholder="Tous les rôles"
              containerClassName="filter-select"
            />
            <Select
              aria-label="Filtrer par statut"
              value={filters.statut}
              onChange={(event) => updateFilter('statut', event.target.value)}
              options={STATUS_OPTIONS}
              placeholder="Tous les statuts"
              containerClassName="filter-select"
            />
            <Select
              aria-label="Filtrer par vérification e-mail"
              value={filters.verification}
              onChange={(event) => updateFilter('verification', event.target.value)}
              options={VERIFICATION_OPTIONS}
              placeholder="Toutes les vérifications"
              containerClassName="filter-select"
            />
            <Button variant="secondary" size="sm" icon="refresh" className="toolbar__reset" onClick={resetFilters}>
              Réinitialiser
            </Button>
          </div>
        </div>

        <DataTable
          label="Utilisateurs"
          columns={columns}
          rows={users}
          loading={loading}
          loadingLabel="Chargement des utilisateurs…"
          rowKey="id_utilisateur"
          empty={{
            icon: 'user',
            title: 'Aucun utilisateur trouvé',
            description: 'Modifiez la recherche ou les filtres pour afficher d’autres comptes.',
          }}
        />

        <nav className="pagination" aria-label="Pagination des utilisateurs">
          <p className="pagination__info" aria-live="polite">
            {meta.total === 0
              ? 'Aucun utilisateur'
              : `${meta.from}–${meta.to} sur ${meta.total} utilisateur${meta.total > 1 ? 's' : ''}`}
          </p>

          <div className="pagination__controls">
            <div className="pagination__navigation">
              <Button
                variant="secondary"
                size="sm"
                icon="arrowLeft"
                disabled={loading || meta.current_page <= 1}
                onClick={() => changePage(meta.current_page - 1)}
              >
                Précédent
              </Button>
              <span className="pagination__page mono">
                Page {meta.current_page} / {meta.last_page}
              </span>
              <Button
                variant="secondary"
                size="sm"
                iconRight="chevronRight"
                disabled={loading || meta.current_page >= meta.last_page}
                onClick={() => changePage(meta.current_page + 1)}
              >
                Suivant
              </Button>
            </div>

            <Select
              aria-label="Utilisateurs par page"
              value={filters.per_page}
              onChange={(event) => updateFilter('per_page', Number(event.target.value))}
              options={[
                { value: 10, label: '10 / page' },
                { value: 25, label: '25 / page' },
                { value: 50, label: '50 / page' },
              ]}
              containerClassName="pagination__size"
            />
          </div>
        </nav>
      </Card>


      <Modal
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title="Détails de l’utilisateur"
        subtitle={detail?.email}
        size="lg"
        footer={
          <>
            {detail?.role === 'organisateur' &&
            ['en_attente', 'expiree'].includes(detail?.organizer_activation?.status) ? (
              <Button
                variant="secondary"
                icon="mail"
                loading={activationBusy === detail.id_utilisateur}
                onClick={() => handleResendActivation(detail)}
              >
                Renvoyer l’activation
              </Button>
            ) : null}
            {detail ? (
              <Button variant="secondary" icon="edit" onClick={() => openEdit(detail)}>
                Modifier
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => setDetail(null)}>
              Fermer
            </Button>
          </>
        }
      >
        {detailLoading ? <LoadingSpinner label="Chargement de la fiche…" /> : null}

        {!detailLoading && detail ? (
          <div className="user-detail">
            <div className="user-detail__identity">
              <Avatar user={detail} size="lg" />
              <div style={{ minWidth: 0 }}>
                <p className="user-detail__name">{detail.nom_complet}</p>
                <p className="user-detail__email">{detail.email}</p>
                <div className="user-detail__badges">
                  <Badge tone={ROLE_TONES[detail.role]}>{detail.role_label}</Badge>
                  <Badge tone={detail.statut === 'actif' ? 'cyan' : 'coral'} dot>
                    {detail.statut_label}
                  </Badge>
                  {secondaryStatus(detail) ? (
                    <Badge tone={VERIFICATION_TONES[secondaryStatus(detail).status] || 'muted'}>
                      {secondaryStatus(detail).label}
                    </Badge>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="user-detail__grid">
              <div className="info-list">
                <div className="info-row">
                  <span className="info-row__label">Prénom</span>
                  <span className="info-row__value">{detail.prenom || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Nom</span>
                  <span className="info-row__value">{detail.nom || '—'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Adresse e-mail</span>
                  <span className="info-row__value">{detail.email}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Téléphone</span>
                  <span className="info-row__value">{detail.telephone || '—'}</span>
                </div>

                {detail.role === 'etudiant' ? (
                  <>
                    <div className="info-row">
                      <span className="info-row__label">CNE</span>
                      <span className="info-row__value mono">{detail.profil?.CNE || '—'}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Département</span>
                      <span className="info-row__value">{detail.profil?.departement || '—'}</span>
                    </div>
                  </>
                ) : null}

                {detail.role === 'organisateur' ? (
                  <>
                    <div className="info-row">
                      <span className="info-row__label">Fonction</span>
                      <span className="info-row__value">{detail.profil?.fonction || '—'}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Organisme</span>
                      <span className="info-row__value">{detail.profil?.organisme || '—'}</span>
                    </div>
                  </>
                ) : null}

                {detail.role === 'administrateur' ? (
                  <div className="info-row">
                    <span className="info-row__label">Niveau d’accès</span>
                    <span className="info-row__value">{detail.profil?.niveau_acces || '—'}</span>
                  </div>
                ) : null}
              </div>


              <div className="info-list">
                {detail.role === 'etudiant' ? (
                  <>
                    <div className="info-row">
                      <span className="info-row__label">Filière</span>
                      <span className="info-row__value">{detail.profil?.filiere || '—'}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Niveau d’études</span>
                      <span className="info-row__value">{detail.profil?.niveau || '—'}</span>
                    </div>
                  </>
                ) : null}

                <div className="info-row">
                  <span className="info-row__label">Date d’inscription</span>
                  <span className="info-row__value">{formatDate(detail.date_creation)}</span>
                </div>
                <div className="info-row">
                  <span className="info-row__label">Statut du compte</span>
                  <span className="info-row__value">{detail.statut_label}</span>
                </div>

                {detail.role === 'etudiant' ? (
                  <div className="info-row">
                    <span className="info-row__label">Vérification e-mail</span>
                    <span className="info-row__value">
                      {detail.email_verification?.label || '—'}
                      {detail.email_verification?.verified_at
                        ? ` · ${formatDate(detail.email_verification.verified_at)}`
                        : ''}
                    </span>
                  </div>
                ) : null}

                {detail.role === 'organisateur' ? (
                  <>
                    <div className="info-row">
                      <span className="info-row__label">Activation organisateur</span>
                      <span className="info-row__value">{detail.organizer_activation?.label || '—'}</span>
                    </div>
                    {detail.organizer_activation?.sent_at ? (
                      <div className="info-row">
                        <span className="info-row__label">Dernier envoi</span>
                        <span className="info-row__value">{formatDate(detail.organizer_activation.sent_at)}</span>
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>

            <p className="user-detail__note">
              <Icon name="shield" size={14} />
              Aucun mot de passe, code OTP ou jeton d’activation n’est affiché dans cette fiche.
            </p>
          </div>
        ) : null}
      </Modal>


      <Modal
        open={Boolean(editTarget)}
        onClose={() => (saving ? undefined : setEditTarget(null))}
        title="Modifier l’utilisateur"
        subtitle={editTarget ? `${editTarget.nom_complet} · ${editTarget.role_label}` : ''}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditTarget(null)} disabled={saving}>
              Annuler
            </Button>
            <Button type="submit" form="user-edit-form" loading={saving}>
              Enregistrer
            </Button>
          </>
        }
      >
        {editTarget ? (
          <form id="user-edit-form" onSubmit={submitEdit} className="stack" noValidate>
            <Alert variant="info" title="Champs protégés">
              Le rôle et le statut du compte ne peuvent pas être modifiés depuis ce formulaire.
            </Alert>

            {editErrors.user || editErrors.role ? (
              <Alert variant="error" title="Modification impossible">
                {editErrors.user || editErrors.role}
              </Alert>
            ) : null}

            <div className="form-grid">
              <Input
                label="Prénom"
                name="prenom"
                value={editForm.prenom}
                onChange={handleEditChange}
                error={editErrors.prenom}
                required
              />
              <Input
                label="Nom"
                name="nom"
                value={editForm.nom}
                onChange={handleEditChange}
                error={editErrors.nom}
                required
              />
              <Input
                label="Adresse e-mail"
                name="email"
                type="email"
                icon="mail"
                value={editForm.email}
                onChange={handleEditChange}
                error={editErrors.email}
                containerClassName="field--full"
                hint={
                  editTarget.role === 'etudiant'
                    ? 'Une nouvelle adresse universitaire déclenche un nouveau code de vérification.'
                    : undefined
                }
                required
              />
              <Input
                label="Téléphone"
                name="telephone"
                type="tel"
                icon="phone"
                value={editForm.telephone}
                onChange={handleEditChange}
                error={editErrors.telephone}
                containerClassName="field--full"
              />

              {editTarget.role === 'etudiant' ? (
                <>
                  <Input
                    label="CNE"
                    name="CNE"
                    value={editForm.CNE}
                    onChange={handleEditChange}
                    error={editErrors.CNE}
                    required
                  />
                  <Input
                    label="Filière"
                    name="filiere"
                    value={editForm.filiere}
                    onChange={handleEditChange}
                    error={editErrors.filiere}
                  />
                  <Input
                    label="Niveau"
                    name="niveau"
                    value={editForm.niveau}
                    onChange={handleEditChange}
                    error={editErrors.niveau}
                  />
                  <Input
                    label="Département"
                    name="departement"
                    value={editForm.departement}
                    onChange={handleEditChange}
                    error={editErrors.departement}
                  />
                </>
              ) : null}

              {editTarget.role === 'organisateur' ? (
                <>
                  <Input
                    label="Fonction"
                    name="fonction"
                    value={editForm.fonction}
                    onChange={handleEditChange}
                    error={editErrors.fonction}
                  />
                  <Input
                    label="Organisme"
                    name="organisme"
                    value={editForm.organisme}
                    onChange={handleEditChange}
                    error={editErrors.organisme}
                  />
                </>
              ) : null}

              {editTarget.role === 'administrateur' ? (
                <Input
                  label="Niveau d’accès"
                  name="niveau_acces"
                  value={editForm.niveau_acces}
                  onChange={handleEditChange}
                  error={editErrors.niveau_acces}
                  containerClassName="field--full"
                />
              ) : null}
            </div>
          </form>
        ) : null}
      </Modal>


      <Modal
        open={createOpen}
        onClose={() => (creating ? undefined : setCreateOpen(false))}
        title="Créer un compte organisateur"
        subtitle="Un lien d’activation sera envoyé par e-mail au nouvel organisateur."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Annuler
            </Button>
            <Button type="submit" form="organizer-create-form" loading={creating}>
              Créer et envoyer l’activation
            </Button>
          </>
        }
      >
        <form id="organizer-create-form" onSubmit={submitCreate} className="stack" noValidate>
          <Alert variant="info" title="Activation séparée">
            Le compte sera créé avec le statut actif, mais l’organisateur devra définir son mot de
            passe via le lien reçu avant de pouvoir se connecter.
          </Alert>

          <div className="form-grid">
            <Input
              label="Prénom"
              name="prenom"
              value={createForm.prenom}
              onChange={handleCreateChange}
              error={createErrors.prenom}
              required
            />
            <Input
              label="Nom"
              name="nom"
              value={createForm.nom}
              onChange={handleCreateChange}
              error={createErrors.nom}
              required
            />
            <Input
              label="Adresse e-mail"
              name="email"
              type="email"
              icon="mail"
              autoComplete="email"
              value={createForm.email}
              onChange={handleCreateChange}
              error={createErrors.email}
              containerClassName="field--full"
              hint="Le lien d’activation sera envoyé à cette adresse."
              required
            />
            <Input
              label="Téléphone"
              name="telephone"
              type="tel"
              icon="phone"
              value={createForm.telephone}
              onChange={handleCreateChange}
              error={createErrors.telephone}
              containerClassName="field--full"
            />
            <Input
              label="Fonction"
              name="fonction"
              value={createForm.fonction}
              onChange={handleCreateChange}
              error={createErrors.fonction}
              placeholder="Ex. Chargé de la vie associative"
            />
            <Input
              label="Organisme"
              name="organisme"
              value={createForm.organisme}
              onChange={handleCreateChange}
              error={createErrors.organisme}
              placeholder="Ex. Université"
            />
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(confirm)}
        onClose={() => (confirmBusy ? undefined : setConfirm(null))}
        onConfirm={confirmStatusChange}
        loading={confirmBusy}
        tone={confirm?.type === 'deactivate' ? 'danger' : 'primary'}
        title={confirm?.type === 'deactivate' ? 'Désactiver ce compte ?' : 'Activer ce compte ?'}
        confirmLabel={confirm?.type === 'deactivate' ? 'Désactiver le compte' : 'Activer le compte'}
        description={
          confirm?.type === 'deactivate'
            ? `Le compte de ${confirm?.user?.nom_complet} ne pourra plus se connecter. Toutes ses données (clubs, adhésions, historique) sont conservées et le compte pourra être réactivé.`
            : `Le compte de ${confirm?.user?.nom_complet} pourra à nouveau se connecter avec ses identifiants existants.`
        }
      />
    </div>
  )
}
