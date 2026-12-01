import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import DashboardWelcome from '../../components/DashboardWelcome'
import DashboardChart from '../../components/DashboardChart'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import StatCard from '../../components/StatCard'
import OperationsDashboard from '../../components/OperationsDashboard'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { requestJoin } from '../../services/adhesionService'
import { getStudentDashboard } from '../../services/dashboardService'
import { statusMeta } from '../../utils/constants'
import { formatDateTime } from '../../utils/format'

export default function StudentDashboard() {
  const { user } = useAuth()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [joiningId, setJoiningId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setData(await getStudentDashboard())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleJoin = async (club) => {
    setJoiningId(club.id_club)

    try {
      await requestJoin(club.id_club)
      toast.success(
        'Demande envoyée',
        `Votre demande pour « ${club.nom} » est en attente de validation.`
      )
      await load()
    } catch (err) {
      toast.error('Demande impossible', err.message)
    } finally {
      setJoiningId(null)
    }
  }

  const profil = user?.profil

  return (
    <div className="stack dashboard">
      <DashboardWelcome
        user={user}
        context={[profil?.filiere, profil?.niveau].filter(Boolean).join(' · ')}
        message="Découvrez les clubs du campus et retrouvez l’avancement de vos demandes d’adhésion."
      >
        <Link to="/clubs" className="btn btn--accent">
          <Icon name="clubs" size={16} />
          Découvrir les clubs
        </Link>
        <Link to="/profile" className="btn btn--primary">
          <Icon name="profile" size={16} />
          Mon profil
        </Link>
      </DashboardWelcome>

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger votre tableau de bord"
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Réessayer
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading && !data ? <LoadingSpinner label="Chargement de votre espace…" /> : null}

      {data ? (
        <>
          <OperationsDashboard data={data.operations} role="etudiant" />
          <div className="grid grid--stats">
            <StatCard
              icon="clubs"
              label="Clubs rejoints"
              value={data.stats.clubs_rejoints}
              hint="Adhésions acceptées"
              tone="cyan"
            />
            <StatCard
              icon="clock"
              label="Demandes en attente"
              value={data.stats.demandes_en_attente}
              hint="En cours de traitement"
              tone="coral"
            />
            <StatCard
              icon="building"
              label="Clubs disponibles"
              value={data.stats.clubs_disponibles}
              hint="Clubs actifs du campus"
            />
            <StatCard
              icon="shield"
              label="Responsabilités"
              value={data.stats.responsabilites}
              hint="Clubs que vous gérez"
              tone="navy"
            />
          </div>

          <div className="grid grid--dashboard">
            <Card className="dashboard-section tone-cyan">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Clubs disponibles</h2>
                  <p className="card__subtitle">Les clubs actifs ouverts aux nouvelles adhésions</p>
                </div>
                <Link to="/clubs">Tout voir</Link>
              </div>

              <div className="card__body">
                {data.clubs_disponibles.length === 0 ? (
                  <EmptyState
                    icon="clubs"
                    title="Aucun club actif pour le moment"
                    description="Les clubs créés par l’administration apparaîtront ici."
                  />
                ) : (
                  <div className="club-mini-list">
                    {data.clubs_disponibles.map((club) => {
                      const meta = club.adhesion_statut ? statusMeta(club.adhesion_statut) : null

                      return (
                        <article className="club-mini" key={club.id_club}>
                          <ClubLogo club={club} size="sm" />
                          <div className="club-mini__body">
                            <Link to={`/clubs/${club.id_club}`} className="club-mini__name">
                              {club.nom}
                            </Link>
                            <p className="club-mini__meta">
                              <span>
                                {club.membres_count} membre
                                {club.membres_count > 1 ? 's' : ''}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{club.responsable?.nom_complet || 'Responsable à désigner'}</span>
                            </p>
                          </div>
                          <div className="club-mini__action">
                            {meta ? (
                              <Badge tone={meta.tone} dot>
                                {meta.label}
                              </Badge>
                            ) : club.peut_rejoindre ? (
                              <Button
                                size="sm"
                                variant="soft"
                                icon="plus"
                                loading={joiningId === club.id_club}
                                onClick={() => handleJoin(club)}
                              >
                                Rejoindre
                              </Button>
                            ) : null}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </div>
            </Card>

            <div className="stack dashboard__secondary">
              <DashboardChart
                title="Suivi de mes adhésions"
                subtitle="Clubs rejoints et demandes en attente"
                totalLabel="suivies"
                items={[
                  { label: 'Clubs rejoints', value: data.stats.clubs_rejoints, tone: 'cyan' },
                  { label: 'En attente', value: data.stats.demandes_en_attente, tone: 'coral' },
                ]}
              />
              <Card className="dashboard-section tone-coral">
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Activités récentes</h2>
                    <p className="card__subtitle">Vos démarches sur EduLink</p>
                  </div>
                  <Link to="/adhesions">Mes adhésions</Link>
                </div>

                <div className="card__body">
                  {data.activites_recentes.length === 0 ? (
                    <EmptyState
                      icon="clock"
                      title="Aucune activité"
                      description="Vos demandes d’adhésion apparaîtront ici."
                    />
                  ) : (
                    <div className="activity-list">
                      {data.activites_recentes.map((activite) => {
                        const meta = statusMeta(activite.statut)

                        return (
                          <div className="activity-item" key={activite.id}>
                            <span
                              className={`activity-item__icon activity-item__icon--${activite.statut}`}
                              aria-hidden="true"
                            >
                              <Icon name="adhesions" size={16} />
                            </span>
                            <div className="activity-item__body">
                              <p className="activity-item__title">{activite.titre}</p>
                              <p className="activity-item__meta">
                                <span>{activite.club}</span>
                                <span className="activity-item__dot" aria-hidden="true" />
                                <span>{formatDateTime(activite.date)}</span>
                              </p>
                            </div>
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </Card>

              <Card className="dashboard-section tone-blue">
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Accès rapides</h2>
                    <p className="card__subtitle">Vos raccourcis</p>
                  </div>
                </div>
                <div className="card__body">
                  <div className="quick-grid">
                    <Link to="/profile" className="quick-card">
                      <span className="quick-card__icon tone-blue" aria-hidden="true">
                        <Icon name="profile" size={17} />
                      </span>
                      <div>
                        <p className="quick-card__title">Mon profil</p>
                        <p className="quick-card__text">Infos et photo</p>
                      </div>
                    </Link>
                    <Link to="/adhesions" className="quick-card">
                      <span className="quick-card__icon tone-coral" aria-hidden="true">
                        <Icon name="adhesions" size={17} />
                      </span>
                      <div>
                        <p className="quick-card__title">Mes adhésions</p>
                        <p className="quick-card__text">Suivi des demandes</p>
                      </div>
                    </Link>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
