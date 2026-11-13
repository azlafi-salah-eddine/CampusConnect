import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import PageHeader from '../../components/PageHeader'
import useToast from '../../hooks/useToast'
import { getManagedClubs, getMyAdhesions, leaveClub } from '../../services/adhesionService'
import { statusMeta } from '../../utils/constants'
import { formatDateTime } from '../../utils/format'

export default function MyAdhesionsPage() {
  const toast = useToast()
  const [adhesions, setAdhesions] = useState([])
  const [managedClubs, setManagedClubs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('demandes')
  const [toLeave, setToLeave] = useState(null)
  const [leaving, setLeaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const [mesAdhesions, clubsGeres] = await Promise.all([
        getMyAdhesions(),
        getManagedClubs(),
      ])
      setAdhesions(mesAdhesions)
      setManagedClubs(clubsGeres)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleLeave = async () => {
    if (!toLeave) return

    setLeaving(true)

    try {
      await leaveClub(toLeave.id_adhesion)
      toast.success('Vous avez quitté le club', 'L’historique de votre adhésion est conservé.')
      setToLeave(null)
      await load()
    } catch (err) {
      toast.error('Action impossible', err.message)
    } finally {
      setLeaving(false)
    }
  }

  const counts = useMemo(
    () => ({
      total: adhesions.length,
      enAttente: adhesions.filter((adhesion) => adhesion.statut === 'en_attente').length,
      acceptees: adhesions.filter((adhesion) => adhesion.statut === 'acceptee').length,
    }),
    [adhesions]
  )

  const columns = [
    {
      key: 'club',
      label: 'Club',
      render: (adhesion) => (
        <div className="data-table__main">
          <ClubLogo
            club={{ nom: adhesion.club?.nom, logo_url: adhesion.club?.logo_url }}
            size="sm"
          />
          <div>
            <Link to={`/clubs/${adhesion.club?.id_club}`} className="data-table__name">
              {adhesion.club?.nom || 'Club supprimé'}
            </Link>
            <p className="data-table__meta">
              {adhesion.club?.statut === 'archive' ? 'Club archivé' : 'Club actif'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'date_demande',
      label: 'Demandé le',
      render: (adhesion) => formatDateTime(adhesion.date_demande),
    },
    {
      key: 'statut',
      label: 'Statut',
      render: (adhesion) => {
        const meta = statusMeta(adhesion.statut)

        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        )
      },
    },
    {
      key: 'decision',
      label: 'Décision',
      render: (adhesion) =>
        adhesion.date_decision ? formatDateTime(adhesion.date_decision) : '—',
    },
    {
      key: 'actions',
      label: '',
      render: (adhesion) =>
        adhesion.statut === 'acceptee' ? (
          <div className="data-table__actions">
            <Button size="sm" variant="danger" icon="logout" onClick={() => setToLeave(adhesion)}>
              Quitter
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Suivi"
        title="Mes adhésions"
        subtitle="Retrouvez l’historique de vos demandes et les clubs dont vous êtes responsable."
        actions={
          <Link to="/clubs" className="btn btn--primary">
            <Icon name="plus" size={16} />
            Rejoindre un club
          </Link>
        }
      />

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger vos adhésions"
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <LoadingSpinner label="Chargement de vos adhésions…" />
      ) : (
        <Card>
          <div className="toolbar">
            <div className="toolbar__left">
              <div className="tabs" role="tablist" aria-label="Sections">
                <button
                  type="button"
                  className={`tab ${tab === 'demandes' ? 'is-active' : ''}`.trim()}
                  onClick={() => setTab('demandes')}
                >
                  Mes demandes<span className="tab__count">{counts.total}</span>
                </button>
                {managedClubs.length > 0 ? (
                  <button
                    type="button"
                    className={`tab ${tab === 'gestion' ? 'is-active' : ''}`.trim()}
                    onClick={() => setTab('gestion')}
                  >
                    Clubs gérés<span className="tab__count">{managedClubs.length}</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="row" style={{ gap: 8 }}>
              <Badge tone="cyan" dot>
                {counts.acceptees} acceptée{counts.acceptees > 1 ? 's' : ''}
              </Badge>
              <Badge tone="coral" dot>
                {counts.enAttente} en attente
              </Badge>
            </div>
          </div>

          {tab === 'demandes' ? (
            <DataTable
              columns={columns}
              rows={adhesions}
              rowKey="id_adhesion"
              empty={{
                icon: 'adhesions',
                title: 'Aucune demande d’adhésion',
                description:
                  'Explorez les clubs du campus et envoyez votre première demande d’adhésion.',
                action: (
                  <Link to="/clubs" className="btn btn--primary btn--sm">
                    Découvrir les clubs
                  </Link>
                ),
              }}
            />
          ) : (
            <div className="card__body">
              {managedClubs.length === 0 ? (
                <EmptyState
                  icon="shield"
                  title="Aucun club géré"
                  description="Les clubs dont vous êtes responsable actif apparaîtront ici."
                />
              ) : (
                <div className="club-grid">
                  {managedClubs.map((club) => (
                    <article className="club-card" key={club.id_club}>
                      <div className="club-card__top">
                        <ClubLogo club={club} size="md" />
                        <Badge tone="blue">Responsable</Badge>
                      </div>
                      <div>
                        <h2 className="club-card__title">{club.nom}</h2>
                        <p className="club-card__description">
                          {club.description || 'Aucune description.'}
                        </p>
                      </div>
                      <div className="club-card__meta">
                        <span className="club-card__meta-item">
                          <Icon name="clubs" size={14} />
                          {club.membres_count} membre{club.membres_count > 1 ? 's' : ''}
                        </span>
                        <span className="club-card__meta-item">
                          <Icon name="clock" size={14} />
                          {club.demandes_en_attente_count} demande
                          {club.demandes_en_attente_count > 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="club-card__footer">
                        <Link
                          to={`/clubs/${club.id_club}/requests`}
                          className="btn btn--primary btn--sm"
                        >
                          Gérer les demandes
                        </Link>
                        <Link
                          to={`/clubs/${club.id_club}`}
                          className="btn btn--secondary btn--sm"
                        >
                          Détails
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      <ConfirmationDialog
        open={Boolean(toLeave)}
        onClose={() => setToLeave(null)}
        onConfirm={handleLeave}
        loading={leaving}
        title="Quitter ce club ?"
        confirmLabel="Quitter le club"
        description={
          toLeave
            ? `Votre adhésion à « ${toLeave.club?.nom} » sera clôturée. L’historique est conservé et une nouvelle demande restera possible.`
            : ''
        }
      />
    </div>
  )
}
