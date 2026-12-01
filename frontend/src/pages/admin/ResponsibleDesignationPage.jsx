import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import Input from '../../components/Input'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useToast from '../../hooks/useToast'
import {
  designateResponsible,
  getDesignation,
  listClubs,
  terminateDesignation,
} from '../../services/clubService'
import { formatDate } from '../../utils/format'
import useDebouncedValue from '../../hooks/useDebouncedValue'

export default function ResponsibleDesignationPage() {
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [clubs, setClubs] = useState([])
  const [selectedId, setSelectedId] = useState(() => searchParams.get('club') || '')
  const [data, setData] = useState(null)
  const [loadingClubs, setLoadingClubs] = useState(true)
  const [loadingData, setLoadingData] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toDesignate, setToDesignate] = useState(null)
  const [toTerminate, setToTerminate] = useState(null)
  const [terminating, setTerminating] = useState(false)
  const [search, setSearch] = useState('')
  const [pagination, setPagination] = useState({ page: 1, per_page: 20 })
  const [clubsMeta, setClubsMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const debouncedSearch = useDebouncedValue(search, 300)
  const [detailPagination, setDetailPagination] = useState({ members_page: 1, history_page: 1, per_page: 20 })

  const loadClubs = useCallback(async () => {
    setLoadingClubs(true)
    setError('')

    try {
      const { clubs: liste, meta } = await listClubs({
        statut: 'tous',
        ...pagination,
        q: debouncedSearch || undefined,
      })
      setClubs(liste)
      setClubsMeta(meta)
      setSelectedId((current) => current || String(liste[0]?.id_club || ''))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoadingClubs(false)
    }
  }, [debouncedSearch, pagination])

  const loadDesignation = useCallback(async (clubId) => {
    if (!clubId) {
      setData(null)
      return
    }

    setLoadingData(true)
    setError('')

    try {
      setData(await getDesignation(clubId, detailPagination))
    } catch (err) {
      setError(err.message)
      setData(null)
    } finally {
      setLoadingData(false)
    }
  }, [detailPagination])

  useEffect(() => {
    loadClubs()
  }, [loadClubs])

  useEffect(() => {
    loadDesignation(selectedId)
  }, [selectedId, loadDesignation])

  const handleSelect = (clubId) => {
    setDetailPagination((current) => ({ ...current, members_page: 1, history_page: 1 }))
    setSelectedId(String(clubId))
    setSearchParams({ club: String(clubId) }, { replace: true })
  }

  const handleDesignate = async () => {
    if (!toDesignate || !selectedId) return

    setSaving(true)

    try {
      await designateResponsible(selectedId, toDesignate.id_utilisateur)
      toast.success(
        'Responsable désigné',
        `${toDesignate.nom_complet} est désormais responsable de « ${data?.club?.nom} ».`
      )
      setToDesignate(null)
      await Promise.all([loadDesignation(selectedId), loadClubs()])
    } catch (err) {
      toast.error('Désignation impossible', err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleTerminate = async () => {
    if (!toTerminate) return

    setTerminating(true)

    try {
      await terminateDesignation(toTerminate.id_designation)
      toast.success('Désignation terminée', 'Le club n’a plus de responsable actif.')
      setToTerminate(null)
      await loadDesignation(selectedId)
    } catch (err) {
      toast.error('Action impossible', err.message)
    } finally {
      setTerminating(false)
    }
  }

  const historiqueColumns = [
    {
      key: 'etudiant',
      label: 'Étudiant',
      render: (designation) => (
        <div className="data-table__main">
          <Avatar
            src={designation.etudiant?.photo_profil}
            name={designation.etudiant?.nom_complet}
            size="sm"
          />
          <div>
            <p className="data-table__name">{designation.etudiant?.nom_complet}</p>
            <p className="data-table__meta">CNE {designation.etudiant?.CNE}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'date_designation',
      width: '18%',
      label: 'Désigné le',
      render: (designation) => formatDate(designation.date_designation),
    },
    {
      key: 'date_fin',
      width: '16%',
      label: 'Fin',
      render: (designation) => (designation.date_fin ? formatDate(designation.date_fin) : '—'),
    },
    {
      key: 'statut',
      label: 'Statut',
      render: (designation) => (
        <Badge tone={designation.statut === 'active' ? 'cyan' : 'muted'} dot>
          {designation.statut === 'active' ? 'Active' : 'Terminée'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (designation) =>
        designation.statut === 'active' ? (
          <div className="data-table__actions">
            <Button
              size="sm"
              variant="danger"
              icon="close"
              onClick={() => setToTerminate(designation)}
            >
              Terminer
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Désignation des responsables"
        subtitle="Choisissez un club puis désignez l’un de ses membres acceptés comme responsable actif."
        actions={
          <Link to="/admin/clubs" className="btn btn--secondary">
            <Icon name="settings" size={16} />
            Gérer les clubs
          </Link>
        }
      />

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger les désignations"
          className="auth-alert"
          action={
            <Button variant="secondary" size="sm" onClick={() => loadDesignation(selectedId)}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loadingClubs ? (
        <LoadingSpinner label="Chargement des clubs…" />
      ) : clubs.length === 0 && !search ? (
        <Card>
          <EmptyState
            icon="building"
            title="Aucun club à gérer"
            description="Créez d’abord un club, acceptez une adhésion puis revenez désigner son responsable."
            action={
              <Link to="/admin/clubs" className="btn btn--primary btn--sm">
                Créer un club
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="designation-layout">
          <Card>
            <div className="card__header">
              <div>
                <h2 className="card__title">Clubs</h2>
                <p className="card__subtitle">{clubsMeta.total} club{clubsMeta.total > 1 ? 's' : ''}</p>
              </div>
            </div>
            <div className="card__body" style={{ padding: 14 }}>
              <Input aria-label="Rechercher un club" placeholder="Rechercher un club…" value={search}
                onChange={(event) => { setSearch(event.target.value); setPagination((current) => ({ ...current, page: 1 })) }} />
              <div className="club-mini-list">
                {clubs.map((club) => (
                  <button
                    key={club.id_club}
                    type="button"
                    className={`club-choice ${
                      String(club.id_club) === String(selectedId) ? 'is-active' : ''
                    }`.trim()}
                    onClick={() => handleSelect(club.id_club)}
                  >
                    <ClubLogo club={club} size="sm" />
                    <span className="club-choice__body">
                      <span className="club-mini__name">{club.nom}</span>
                      <span className="club-mini__meta">
                        {club.responsable?.nom_complet || 'Aucun responsable'}
                      </span>
                    </span>
                    {club.statut === 'archive' ? <Badge tone="muted">Archivé</Badge> : null}
                  </button>
                ))}
              </div>
              <Pagination meta={clubsMeta} loading={loadingClubs} filters={pagination}
                filter={(key, value) => setPagination((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))}
                label="clubs" />
            </div>
          </Card>

          {loadingData ? (
            <LoadingSpinner label="Chargement du club…" />
          ) : data ? (
            <div className="stack">
              <div
                className={`responsible-card ${
                  data.responsable ? '' : 'responsible-card--empty'
                }`.trim()}
              >
                <p className="responsible-card__label">Responsable actif</p>

                {data.responsable ? (
                  <>
                    <div className="responsible-card__person">
                      <Avatar
                        src={data.responsable.etudiant?.photo_profil}
                        name={data.responsable.etudiant?.nom_complet}
                        size="md"
                      />
                      <div>
                        <p className="responsible-card__name">
                          {data.responsable.etudiant?.nom_complet}
                        </p>
                        <p className="responsible-card__meta">
                          CNE {data.responsable.etudiant?.CNE} · désigné le{' '}
                          {formatDate(data.responsable.date_designation)}
                        </p>
                      </div>
                    </div>

                    <div className="row" style={{ marginTop: 14 }}>
                      <Button
                        size="sm"
                        variant="danger"
                        icon="close"
                        onClick={() => setToTerminate(data.responsable)}
                      >
                        Terminer la désignation
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-muted" style={{ fontSize: 13, marginTop: 8 }}>
                    Aucun responsable actif. Désignez un membre accepté ci-dessous pour déléguer la
                    gestion des adhésions.
                  </p>
                )}
              </div>

              <Card>
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Membres acceptés</h2>
                    <p className="card__subtitle">
                      Seuls les membres acceptés peuvent devenir responsables
                    </p>
                  </div>
                  <Badge tone="muted">{data.membres_meta.total}</Badge>
                </div>

                {data.membres.length === 0 ? (
                  <EmptyState
                    icon="clubs"
                    title="Aucun membre accepté"
                    description="Acceptez une première demande d’adhésion pour pouvoir désigner un responsable."
                    action={
                      <Link
                        to={`/clubs/${data.club.id_club}`}
                        className="btn btn--primary btn--sm"
                      >
                        Voir les demandes du club
                      </Link>
                    }
                  />
                ) : (
                  <div className="card__body" style={{ paddingTop: 6, paddingBottom: 6 }}>
                    {data.membres.map((membre) => (
                      <div
                        className="member-item"
                        key={membre.id_utilisateur}
                        style={{ padding: '12px 0' }}
                      >
                        <Avatar src={membre.photo_profil} name={membre.nom_complet} size="sm" />
                        <div className="member-item__body">
                          <p className="member-item__name">
                            {membre.nom_complet}
                            {membre.est_responsable ? (
                              <Badge tone="cyan" dot>
                                Responsable actif
                              </Badge>
                            ) : null}
                          </p>
                          <p className="member-item__meta">
                            CNE {membre.CNE} · {membre.filiere || 'Filière non renseignée'}
                            {membre.niveau ? ` · ${membre.niveau}` : ''}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={membre.est_responsable ? 'secondary' : 'soft'}
                          disabled={membre.est_responsable || saving}
                          onClick={() => setToDesignate(membre)}
                        >
                          {membre.est_responsable ? 'Déjà responsable' : 'Désigner'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <Pagination meta={data.membres_meta} loading={loadingData} filters={detailPagination}
                  filter={(key, value) => setDetailPagination((current) => key === 'page'
                    ? { ...current, members_page: value }
                    : { ...current, per_page: value, members_page: 1, history_page: 1 })} label="membres" />
              </Card>

              <Card>
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Historique des désignations</h2>
                    <p className="card__subtitle">Toutes les désignations de ce club</p>
                  </div>
                </div>
                <DataTable
                  label="Historique des désignations"
                  columns={historiqueColumns}
                  rows={data.historique}
                  rowKey="id_designation"
                  loading={false}
                  empty={{
                    icon: 'shield',
                    title: 'Aucune désignation',
                    description: 'L’historique apparaîtra après la première désignation.',
                  }}
                />
                <Pagination meta={data.historique_meta} loading={loadingData} filters={detailPagination}
                  filter={(key, value) => setDetailPagination((current) => key === 'page'
                    ? { ...current, history_page: value }
                    : { ...current, per_page: value, members_page: 1, history_page: 1 })} label="désignations" />
              </Card>
            </div>
          ) : (
            <Card>
              <EmptyState
                icon="shield"
                title="Sélectionnez un club"
                description="Choisissez un club dans la liste pour consulter ses membres et son responsable."
              />
            </Card>
          )}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(toDesignate)}
        onClose={() => setToDesignate(null)}
        onConfirm={handleDesignate}
        loading={saving}
        tone="primary"
        title="Désigner ce responsable ?"
        confirmLabel="Désigner comme responsable"
        description={
          toDesignate
            ? `${toDesignate.nom_complet} deviendra responsable actif de « ${data?.club?.nom} ». ${
                data?.responsable
                  ? 'La désignation actuelle sera automatiquement terminée.'
                  : ''
              }`
            : ''
        }
      />

      <ConfirmationDialog
        open={Boolean(toTerminate)}
        onClose={() => setToTerminate(null)}
        onConfirm={handleTerminate}
        loading={terminating}
        title="Terminer cette désignation ?"
        confirmLabel="Terminer la désignation"
        description="Le club n’aura plus de responsable actif. L’historique de la désignation reste conservé et l’administrateur pourra traiter les demandes d’adhésion en attendant une nouvelle désignation."
      />
    </div>
  )
}
