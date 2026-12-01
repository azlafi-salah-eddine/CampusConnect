import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import Pagination from '../../components/Pagination'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { decideAdhesion, leaveClub, requestJoin } from '../../services/adhesionService'
import { getClub } from '../../services/clubService'
import { clubStatusMeta, statusMeta } from '../../utils/constants'
import { formatDate, formatDateTime } from '../../utils/format'

export default function ClubDetailsPage() {
  const { clubId } = useParams()
  const { user } = useAuth()
  const toast = useToast()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [decidingId, setDecidingId] = useState(null)
  const [pagination, setPagination] = useState({ page: 1, per_page: 20 })

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setData(await getClub(clubId, pagination))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [clubId, pagination])

  useEffect(() => {
    load()
  }, [load])

  const handleJoin = async () => {
    setJoining(true)

    try {
      await requestJoin(clubId)
      toast.success('Demande envoyée', 'Votre demande d’adhésion est en attente de validation.')
      await load()
    } catch (err) {
      toast.error('Demande impossible', err.message)
    } finally {
      setJoining(false)
    }
  }

  const handleLeave = async () => {
    if (!data?.club?.mon_adhesion?.id_adhesion) return

    setLeaving(true)

    try {
      await leaveClub(data.club.mon_adhesion.id_adhesion)
      toast.success('Vous avez quitté le club', 'Votre historique d’adhésion est conservé.')
      setConfirmLeave(false)
      await load()
    } catch (err) {
      toast.error('Action impossible', err.message)
    } finally {
      setLeaving(false)
    }
  }

  const handleDecision = async (adhesion, statut) => {
    setDecidingId(adhesion.id_adhesion)

    try {
      await decideAdhesion(adhesion.id_adhesion, statut)
      toast.success(
        statut === 'acceptee' ? 'Demande acceptée' : 'Demande refusée',
        `${adhesion.etudiant?.nom_complet || 'L’étudiant'} a été notifié.`
      )
      await load()
    } catch (err) {
      toast.error('Décision impossible', err.message)
    } finally {
      setDecidingId(null)
    }
  }

  if (loading) {
    return <LoadingSpinner label="Chargement du club…" />
  }

  if (error || !data) {
    return (
      <div className="stack">
        <Alert
          variant="error"
          title="Impossible de charger ce club"
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
        <Link to="/clubs" className="btn btn--secondary">
          <Icon name="arrowLeft" size={16} />
          Retour aux clubs
        </Link>
      </div>
    )
  }

  const { club, membres, demandes_en_attente: demandes, permissions } = data
  const statut = clubStatusMeta(club.statut)
  const adhesion = club.adhesion_statut ? statusMeta(club.adhesion_statut) : null
  const estResponsable = club.responsable?.id_utilisateur === user?.id_utilisateur
  const peutQuitter = club.mon_adhesion?.statut === 'acceptee' && !estResponsable

  return (
    <div className="stack">
      <div>
        <Link to="/clubs" className="btn btn--ghost btn--sm">
          <Icon name="arrowLeft" size={15} />
          Retour aux clubs
        </Link>
      </div>

      <Card>
        <div className="detail-hero">
          <div className="detail-hero__identity">
            <ClubLogo club={club} size="lg" />
            <div>
              <h1 className="detail-hero__title">{club.nom}</h1>
              <div className="detail-hero__badges">
                <Badge tone={statut.tone} dot>
                  {statut.label}
                </Badge>
                {adhesion ? (
                  <Badge tone={adhesion.tone} dot>
                    Mon adhésion · {adhesion.label}
                  </Badge>
                ) : null}
                {estResponsable ? <Badge tone="blue">Vous êtes responsable</Badge> : null}
              </div>
              <p className="detail-hero__description">
                {club.description || 'Ce club n’a pas encore de description.'}
              </p>
            </div>
          </div>

          <div className="detail-hero__actions">
            {permissions.peut_rejoindre ? (
              <Button icon="plus" loading={joining} onClick={handleJoin}>
                Rejoindre le club
              </Button>
            ) : null}

            {peutQuitter ? (
              <Button variant="danger" icon="logout" onClick={() => setConfirmLeave(true)}>
                Quitter le club
              </Button>
            ) : null}

            {permissions.peut_gerer_demandes ? (
              <Link to={`/clubs/${club.id_club}/requests`} className="btn btn--primary">
                <Icon name="adhesions" size={16} />
                Gérer les demandes
              </Link>
            ) : null}

            {permissions.peut_administrer ? (
              <>
                <Link to="/admin/clubs" className="btn btn--secondary">
                  <Icon name="edit" size={16} />
                  Gérer le club
                </Link>
                <Link
                  to={`/admin/responsables?club=${club.id_club}`}
                  className="btn btn--secondary"
                >
                  <Icon name="shield" size={16} />
                  Responsable
                </Link>
              </>
            ) : null}
          </div>
        </div>

        <div className="detail-meta-grid">
          <div className="detail-meta">
            <p className="detail-meta__label">Membres actifs</p>
            <p className="detail-meta__value mono">{club.membres_count}</p>
          </div>
          <div className="detail-meta">
            <p className="detail-meta__label">Responsable</p>
            <p className="detail-meta__value detail-meta__value--sm">
              {club.responsable?.nom_complet || 'Non désigné'}
            </p>
          </div>
          <div className="detail-meta">
            <p className="detail-meta__label">Créé le</p>
            <p className="detail-meta__value detail-meta__value--sm">
              {formatDate(club.date_creation)}
            </p>
          </div>
          <div className="detail-meta">
            <p className="detail-meta__label">Demandes en attente</p>
            <p className="detail-meta__value mono">{club.demandes_en_attente_count}</p>
          </div>
        </div>
      </Card>

      {club.statut === 'archive' ? (
        <Alert variant="warning" title="Club archivé">
          Ce club est archivé : il n’accepte plus de nouvelles demandes d’adhésion.
        </Alert>
      ) : null}

      <div className="grid grid--dashboard">
        <Card>
          <div className="card__header">
            <div>
              <h2 className="card__title">Membres du club</h2>
              <p className="card__subtitle">
                {club.membres_count} membre{club.membres_count > 1 ? 's' : ''} actif
                {club.membres_count > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          {membres.length === 0 ? (
            <EmptyState
              icon="clubs"
              title="Aucun membre actif"
              description="Les adhésions acceptées par le responsable apparaîtront ici."
            />
          ) : (
            <div className="member-list">
              {membres.map((membre) => (
                <div className="member-item" key={membre.id_utilisateur}>
                  <Avatar src={membre.photo_profil} name={membre.nom_complet} size="sm" />
                  <div className="member-item__body">
                    <p className="member-item__name">
                      {membre.nom_complet}
                      {membre.est_responsable ? <Badge tone="blue">Responsable</Badge> : null}
                    </p>
                    <p className="member-item__meta">
                      {membre.CNE} · {membre.filiere || 'Filière non renseignée'}
                      {membre.niveau ? ` · ${membre.niveau}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Pagination meta={data.membres_meta} loading={loading} filters={pagination}
            filter={(key, value) => setPagination((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))} label="membres" />
        </Card>

        <div className="stack">
          <Card>
            <div className="card__header">
              <div>
                <h2 className="card__title">Responsable actif</h2>
                <p className="card__subtitle">Désigné par l’administration</p>
              </div>
            </div>
            <div className="card__body">
              {club.responsable ? (
                <>
                  <div className="profile-inline">
                    <Avatar
                      src={club.responsable.photo_profil}
                      name={club.responsable.nom_complet}
                      size="lg"
                    />
                    <div className="profile-inline__body">
                      <p className="profile-inline__name">{club.responsable.nom_complet}</p>
                      <p className="profile-inline__meta">
                        {[club.responsable.CNE, club.responsable.email].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="info-row" style={{ marginTop: 16 }}>
                    <span className="info-row__label">Désigné le</span>
                    <span className="info-row__value">
                      {formatDate(club.responsable.date_designation)}
                    </span>
                  </div>
                </>
              ) : (
                <EmptyState
                  icon="shield"
                  title="Responsable non désigné"
                  description="L’administrateur peut désigner un membre accepté comme responsable du club."
                />
              )}
            </div>
          </Card>

          {permissions.peut_gerer_demandes ? (
            <Card>
              <div className="card__header">
                <div>
                  <h2 className="card__title">Demandes en attente</h2>
                  <p className="card__subtitle">Candidatures à traiter</p>
                </div>
                <Link to={`/clubs/${club.id_club}/requests`}>Tout voir</Link>
              </div>
              <div className="card__body">
                {demandes.length === 0 ? (
                  <EmptyState
                    icon="checkCircle"
                    title="Aucune demande en attente"
                    description="Toutes les candidatures ont été traitées."
                  />
                ) : (
                  <div className="activity-list">
                    {demandes.map((demande) => (
                      <div className="activity-item" key={demande.id_adhesion}>
                        <span
                          className="activity-item__icon activity-item__icon--en_attente"
                          aria-hidden="true"
                        >
                          <Icon name="adhesions" size={16} />
                        </span>
                        <div className="activity-item__body">
                          <p className="activity-item__title">
                            {demande.etudiant?.nom_complet}
                          </p>
                          <p className="activity-item__meta">
                            <span>{demande.etudiant?.CNE}</span>
                            <span className="activity-item__dot" aria-hidden="true" />
                            <span>{formatDateTime(demande.date_demande)}</span>
                          </p>
                        </div>
                        <div className="row" style={{ gap: 6 }}>
                          <Button
                            size="sm"
                            variant="soft"
                            loading={decidingId === demande.id_adhesion}
                            onClick={() => handleDecision(demande, 'acceptee')}
                          >
                            Accepter
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            loading={decidingId === demande.id_adhesion}
                            onClick={() => handleDecision(demande, 'refusee')}
                          >
                            Refuser
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          ) : permissions.peut_administrer && club.responsable ? (
            <Alert variant="info" title="Gestion déléguée au responsable">
              Les demandes d’adhésion de ce club sont gérées par son responsable actif. Vous pouvez
              suivre les membres et mettre à jour la désignation depuis l’administration.
            </Alert>
          ) : null}
        </div>
      </div>

      <ConfirmationDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={handleLeave}
        loading={leaving}
        title="Quitter ce club ?"
        confirmLabel="Quitter le club"
        description="Votre adhésion sera clôturée. L’historique restera conservé et vous pourrez envoyer une nouvelle demande plus tard."
      />
    </div>
  )
}
