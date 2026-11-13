import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import StatCard from '../../components/StatCard'
import useAuth from '../../hooks/useAuth'
import { getAdminDashboard } from '../../services/dashboardService'
import { clubStatusMeta } from '../../utils/constants'
import { formatDate, formatDateTime, formatLongDate } from '../../utils/format'

export default function AdminDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setData(await getAdminDashboard())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const clubColumns = [
    {
      key: 'nom',
      label: 'Club',
      render: (club) => (
        <div className="data-table__main">
          <ClubLogo club={club} size="sm" />
          <div>
            <Link to={`/clubs/${club.id_club}`} className="data-table__name">
              {club.nom}
            </Link>
            <p className="data-table__meta">
              {club.membres_count} membre{club.membres_count > 1 ? 's' : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'statut',
      label: 'Statut',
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
      key: 'responsable',
      label: 'Responsable',
      render: (club) => club.responsable?.nom_complet || <span className="text-soft">Non désigné</span>,
    },
    {
      key: 'date_creation',
      label: 'Créé le',
      render: (club) => formatDate(club.date_creation),
    },
  ]

  return (
    <div className="stack">
      <section className="dashboard-welcome">
        <div className="dashboard-welcome__text">
          <div className="dashboard-welcome__avatar" aria-hidden="true">
            {(user?.prenom?.[0] || '') + (user?.nom?.[0] || '')}
          </div>
          <div>
            <h1 className="dashboard-welcome__title">Bonjour, {user?.prenom} </h1>
            <p className="dashboard-welcome__subtitle">
              {formatLongDate()} · Administration EduLink
            </p>
          </div>
        </div>
        <div className="dashboard-welcome__actions">
          <Link to="/admin/clubs" className="btn btn--secondary">
            <Icon name="settings" size={16} />
            Gérer les clubs
          </Link>
          <Link to="/admin/responsables" className="btn btn--primary">
            <Icon name="shield" size={16} />
            Désigner un responsable
          </Link>
        </div>
      </section>

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger le tableau de bord"
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading && !data ? <LoadingSpinner label="Chargement des statistiques…" /> : null}

      {data ? (
        <>
          <div className="grid grid--stats">
            <StatCard
              icon="clubs"
              label="Utilisateurs"
              value={data.stats.utilisateurs}
              hint="Tous rôles confondus"
            />
            <StatCard
              icon="graduation"
              label="Étudiants"
              value={data.stats.etudiants}
              hint="Comptes étudiants"
              tone="cyan"
            />
            <StatCard
              icon="building"
              label="Clubs"
              value={data.stats.clubs}
              hint={`${data.stats.clubs_actifs} actifs · ${data.stats.clubs_archives} archivés`}
              tone="navy"
            />
            <StatCard
              icon="clock"
              label="Demandes en attente"
              value={data.stats.demandes_en_attente}
              hint="Adhésions à traiter"
              tone="coral"
            />
          </div>

          <div className="grid grid--dashboard">
            <Card>
              <div className="card__header">
                <div>
                  <h2 className="card__title">Clubs récents</h2>
                  <p className="card__subtitle">Les derniers clubs créés sur la plateforme</p>
                </div>
                <Link to="/admin/clubs">Gérer</Link>
              </div>
              <div className="card__body card__body--flush">
                <DataTable
                  columns={clubColumns}
                  rows={data.clubs_recents}
                  rowKey="id_club"
                  loading={false}
                  empty={{
                    icon: 'building',
                    title: 'Aucun club pour le moment',
                    description:
                      'Créez le premier club depuis la page de gestion des clubs.',
                  }}
                />
              </div>
            </Card>

            <div className="stack">
              <Card>
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Répartition des comptes</h2>
                    <p className="card__subtitle">Données réelles issues de MySQL</p>
                  </div>
                </div>
                <div className="card__body">
                  <div className="info-list">
                    <div className="info-row">
                      <span className="info-row__label">Étudiants</span>
                      <span className="info-row__value">{data.stats.etudiants}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Organisateurs</span>
                      <span className="info-row__value">{data.stats.organisateurs}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Administrateurs</span>
                      <span className="info-row__value">{data.stats.administrateurs}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Responsables actifs</span>
                      <span className="info-row__value">{data.stats.responsables_actifs}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Adhésions acceptées</span>
                      <span className="info-row__value">{data.stats.adhesions_acceptees}</span>
                    </div>
                  </div>
                </div>
              </Card>

              <Card>
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Demandes en attente</h2>
                    <p className="card__subtitle">Les plus anciennes à traiter</p>
                  </div>
                </div>
                <div className="card__body">
                  {data.demandes_recentes.length === 0 ? (
                    <EmptyState
                      icon="checkCircle"
                      title="Aucune demande en attente"
                      description="Toutes les demandes d’adhésion ont été traitées."
                    />
                  ) : (
                    <div className="activity-list">
                      {data.demandes_recentes.map((demande) => (
                        <div className="activity-item" key={demande.id_adhesion}>
                          <span
                            className="activity-item__icon activity-item__icon--en_attente"
                            aria-hidden="true"
                          >
                            <Icon name="clock" size={16} />
                          </span>
                          <div className="activity-item__body">
                            <p className="activity-item__title">
                              {demande.etudiant?.nom_complet || 'Étudiant'}
                            </p>
                            <p className="activity-item__meta">
                              <span>{demande.club?.nom}</span>
                              <span className="activity-item__dot" aria-hidden="true" />
                              <span>{formatDateTime(demande.date_demande)}</span>
                            </p>
                          </div>
                          <Link
                            to={`/clubs/${demande.club?.id_club}`}
                            className="btn btn--ghost btn--sm"
                          >
                            Voir
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
