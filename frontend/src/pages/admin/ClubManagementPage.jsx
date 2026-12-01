import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import DataTable from '../../components/DataTable'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import LoadingSpinner from '../../components/LoadingSpinner'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import useToast from '../../hooks/useToast'
import { archiveClub, createClub, listClubs, updateClub } from '../../services/clubService'
import { clubStatusMeta } from '../../utils/constants'
import { formatDate } from '../../utils/format'

const EMPTY_CLUB = { nom: '', description: '' }

export default function ClubManagementPage() {
  const toast = useToast()
  const [clubs, setClubs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [pagination, setPagination] = useState({ page: 1, per_page: 20 })
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [stats, setStats] = useState({ total: 0, actifs: 0, archives: 0 })
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(EMPTY_CLUB)
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [toArchive, setToArchive] = useState(null)
  const [archiving, setArchiving] = useState(false)
  const [logoFile, setLogoFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(null)
  const [removeLogo, setRemoveLogo] = useState(false)
  const logoInputRef = useRef(null)
  const debouncedSearch = useDebouncedValue(search, 300)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const result = await listClubs({ statut: 'tous', ...pagination, q: debouncedSearch || undefined })
      setClubs(result.clubs)
      setMeta(result.meta)
      setStats(result.stats)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, pagination])

  useEffect(() => {
    load()
  }, [load])

  const openCreate = () => {
    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
    setForm(EMPTY_CLUB)
    setFormErrors({})
    setLogoFile(null)
    setLogoPreview(null)
    setRemoveLogo(false)
    setModal({ mode: 'create', club: null })
  }

  const openEdit = (club) => {
    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
    setForm({ nom: club.nom, description: club.description || '' })
    setFormErrors({})
    setLogoFile(null)
    setLogoPreview(club.logo_url || null)
    setRemoveLogo(false)
    setModal({ mode: 'edit', club })
  }

  const closeModal = () => {
    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
    setModal(null)
    setLogoFile(null)
    setLogoPreview(null)
    setRemoveLogo(false)

    if (logoInputRef.current) logoInputRef.current.value = ''
  }

  const handleFormChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))

    if (formErrors[name]) {
      setFormErrors((current) => {
        const next = { ...current }
        delete next[name]

        return next
      })
    }
  }

  const handleLogoChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFormErrors((current) => ({
        ...current,
        logo: 'Le logo doit être au format PNG, JPG, JPEG ou WEBP.',
      }))
      event.target.value = ''
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setFormErrors((current) => ({
        ...current,
        logo: 'Le logo ne doit pas dépasser 2 Mo.',
      }))
      event.target.value = ''
      return
    }

    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)

    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
    setRemoveLogo(false)
    setFormErrors((current) => {
      const next = { ...current }
      delete next.logo

      return next
    })
  }

  const handleRemoveLogo = () => {
    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)

    setLogoFile(null)
    setLogoPreview(null)
    setRemoveLogo(true)

    if (logoInputRef.current) logoInputRef.current.value = ''
    setFormErrors((current) => {
      const next = { ...current }
      delete next.logo

      return next
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}

    if (!form.nom.trim()) nextErrors.nom = 'Le nom du club est obligatoire.'

    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSaving(true)

    try {
      const payload = new FormData()
      payload.append('nom', form.nom.trim())
      payload.append('description', form.description.trim())

      if (logoFile) payload.append('logo', logoFile)
      if (removeLogo) payload.append('remove_logo', '1')

      if (modal.mode === 'create') {
        await createClub(payload)
        toast.success('Club créé', `« ${form.nom.trim()} » est maintenant disponible.`)
      } else {
        await updateClub(modal.club.id_club, payload)
        toast.success('Club modifié', `« ${form.nom.trim()} » a été mis à jour.`)
      }

      closeModal()
      await load()
    } catch (err) {
      setFormErrors(err.errors || {})
      toast.error('Enregistrement impossible', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleArchive = async () => {
    if (!toArchive) return

    setArchiving(true)

    try {
      await archiveClub(toArchive.id_club)
      toast.success('Club archivé', `« ${toArchive.nom} » n’accepte plus de demandes.`)
      setToArchive(null)
      await load()
    } catch (err) {
      toast.error('Archivage impossible', err.message)
    } finally {
      setArchiving(false)
    }
  }

  const filteredClubs = clubs

  const columns = [
    {
      key: 'nom',
      label: 'Club',
      width: '29%',
      render: (club) => (
        <div className="data-table__main">
          <ClubLogo club={club} size="sm" />
          <div>
            <p className="data-table__name">{club.nom}</p>
            <p className="data-table__meta data-table__description" title={club.description || undefined}>
              {club.description || 'Aucune description'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'statut',
      label: 'Statut',
      width: '9%',
      render: (club) => {
        const meta = clubStatusMeta(club.statut)

        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        )
      },
    },
    {
      key: 'membres_count',
      align: 'end',
      width: '8%',
      label: 'Membres',
      render: (club) => club.membres_count,
    },
    {
      key: 'responsable',
      label: 'Responsable',
      width: '14%',
      render: (club) =>
        club.responsable?.nom_complet || <span className="text-soft">Non désigné</span>,
    },
    {
      key: 'date_creation',
      width: '13%',
      label: 'Créé le',
      render: (club) => formatDate(club.date_creation),
    },
    {
      key: 'actions',
      label: 'Actions',
      width: '27%',
      render: (club) => (
        <div className="data-table__actions">
          <Link to={`/clubs/${club.id_club}`} className="btn btn--ghost btn--sm">
            Voir
          </Link>
          <Button size="sm" variant="secondary" icon="edit" onClick={() => openEdit(club)}>
            Modifier
          </Button>
          {club.statut === 'actif' ? (
            <Button
              size="sm"
              variant="danger"
              icon="archive"
              onClick={() => setToArchive(club)}
            >
              Archiver
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Gestion des clubs"
        subtitle="Créez de nouveaux clubs, mettez à jour leurs informations et archivez-les lorsque nécessaire."
        actions={
          <Button icon="plus" onClick={openCreate}>
            Nouveau club
          </Button>
        }
      />

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger les clubs"
          className="auth-alert"
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      <div className="management-summary">
        <div className="summary-tile">
          <span className="summary-tile__icon tone-blue" aria-hidden="true">
            <Icon name="building" size={17} />
          </span>
          <div>
            <p className="summary-tile__value mono">{stats.total}</p>
            <p className="summary-tile__label">Clubs au total</p>
          </div>
        </div>
        <div className="summary-tile">
          <span className="summary-tile__icon tone-cyan" aria-hidden="true">
            <Icon name="checkCircle" size={17} />
          </span>
          <div>
            <p className="summary-tile__value mono">{stats.actifs}</p>
            <p className="summary-tile__label">Clubs actifs</p>
          </div>
        </div>
        <div className="summary-tile">
          <span className="summary-tile__icon tone-coral" aria-hidden="true">
            <Icon name="archive" size={17} />
          </span>
          <div>
            <p className="summary-tile__value mono">{stats.archives}</p>
            <p className="summary-tile__label">Clubs archivés</p>
          </div>
        </div>
      </div>

      <Card>
        <div className="toolbar">
          <div className="toolbar__left">
            <div className="search-field">
              <Icon name="search" size={17} />
              <input
                type="search"
                className="input"
                placeholder="Rechercher un club…"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPagination((current) => ({ ...current, page: 1 }))
                }}
                aria-label="Rechercher un club"
              />
            </div>
          </div>
          <Badge tone="muted">
            {meta.total} résultat{meta.total > 1 ? 's' : ''}
          </Badge>
        </div>

        {loading ? (
          <LoadingSpinner label="Chargement des clubs…" />
        ) : (
          <DataTable
            label="Clubs"
            className="club-management-table"
            columns={columns}
            rows={filteredClubs}
            rowKey="id_club"
            empty={{
              icon: 'building',
              title: 'Aucun club',
              description: 'Créez votre premier club pour lancer la vie associative du campus.',
              action: (
                <Button size="sm" icon="plus" onClick={openCreate}>
                  Créer un club
                </Button>
              ),
            }}
          />
        )}
        <Pagination meta={meta} loading={loading} filters={pagination} filter={(key, value) => setPagination((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))} label="clubs" />
      </Card>

      <Modal
        open={Boolean(modal)}
        onClose={() => (saving ? null : closeModal())}
        title={modal?.mode === 'edit' ? 'Modifier le club' : 'Créer un nouveau club'}
        subtitle="Les clubs créés sont immédiatement visibles par les étudiants."
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Annuler
            </Button>
            <Button type="submit" form="club-form" loading={saving} icon="check">
              {modal?.mode === 'edit' ? 'Enregistrer' : 'Créer le club'}
            </Button>
          </>
        }
      >
        <form id="club-form" onSubmit={handleSubmit} noValidate>
          <div className="stack stack--sm">
            <Input
              label="Nom du club"
              name="nom"
              value={form.nom}
              onChange={handleFormChange}
              error={formErrors.nom}
              placeholder="Ex. Club Robotique"
              required
            />

            <div className="field">
              <p className="field__label">Logo du club</p>
              <div className="logo-upload">
                <ClubLogo
                  club={{ nom: form.nom || 'Nouveau club', logo_url: logoPreview }}
                  size="lg"
                />
                <div className="logo-upload__body">
                  <div className="logo-upload__actions">
                    <button
                      type="button"
                      className="logo-upload__label"
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <Icon name="camera" size={15} />
                      {logoPreview ? 'Changer le logo' : 'Choisir un logo'}
                    </button>
                    <input
                      ref={logoInputRef}
                      id="club-logo-input"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="profile-photo-input"
                      onChange={handleLogoChange}
                      aria-label="Choisir le logo du club"
                    />
                    {logoPreview ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon="trash"
                        onClick={handleRemoveLogo}
                      >
                        Retirer
                      </Button>
                    ) : null}
                  </div>

                  {removeLogo ? (
                    <span className="logo-upload__note">
                      Le logo sera supprimé à l’enregistrement.
                    </span>
                  ) : (
                    <span className="logo-upload__note">
                      PNG, JPG, JPEG ou WEBP · 2 Mo maximum
                    </span>
                  )}

                  {formErrors.logo ? (
                    <p className="field__error">{formErrors.logo}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="club-description">
                Description
              </label>
              <textarea
                id="club-description"
                name="description"
                className={`textarea ${formErrors.description ? 'textarea--error' : ''}`.trim()}
                value={form.description}
                onChange={handleFormChange}
                placeholder="Présentez les activités et objectifs du club…"
                rows={5}
              />
              {formErrors.description ? (
                <p className="field__error">{formErrors.description}</p>
              ) : (
                <p className="field__hint">Facultatif · 5000 caractères maximum</p>
              )}
            </div>

            {formErrors.club || formErrors.role ? (
              <Alert variant="error" title="Création impossible">
                {formErrors.club || formErrors.role}
              </Alert>
            ) : null}
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(toArchive)}
        onClose={() => setToArchive(null)}
        onConfirm={handleArchive}
        loading={archiving}
        title="Archiver ce club ?"
        confirmLabel="Archiver le club"
        description={
          toArchive
            ? `« ${toArchive.nom} » ne sera plus visible dans la liste des clubs actifs et n’acceptera plus de nouvelles demandes d’adhésion. Les données existantes sont conservées.`
            : ''
        }
      />
    </div>
  )
}
