import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import DashboardWelcome from '../../components/DashboardWelcome'
import DashboardChart from '../../components/DashboardChart'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import StatCard from '../../components/StatCard'
import OperationsDashboard from '../../components/OperationsDashboard'
import useAuth from '../../hooks/useAuth'
import { getOrganizerDashboard } from '../../services/dashboardService'
import { formatDate } from '../../utils/format'

const AVAILABLE_MODULES = [
  {
    icon: 'calendar',
    title: 'Événements de club',
    text: 'Créez, publiez et suivez les événements de vos clubs.',
    to: '/evenements',
  },
  {
    icon: 'adhesions',
    title: 'Messagerie',
    text: 'Échangez directement avec les étudiants et les organisateurs.',
    to: '/messages',
  },
  {
    icon: 'briefcase',
    title: 'Réservations de matériel',
    text: 'Réservez le matériel nécessaire à vos activités.',
    to: '/materiel',
  },
]

export default function OrganizerDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setData(await getOrganizerDashboard())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const profilUtilisateur = data?.user || user
  const profil = profilUtilisateur?.profil

  return (
    <div className="stack dashboard">
      <DashboardWelcome
        user={profilUtilisateur}
        context={[profil?.fonction || 'Organisateur', profil?.organisme].filter(Boolean).join(' · ')}
        message="Gardez une vue sur la vie associative et retrouvez les outils de votre espace organisateur."
      >
        <Link to="/clubs" className="btn btn--accent">
          <Icon name="clubs" size={16} />
          Consulter les clubs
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
          <OperationsDashboard data={data.operations} role="organisateur" />
          <div className="grid grid--stats grid--stats-three">
            <StatCard
              icon="building"
              label="Clubs actifs"
              value={data.stats.clubs_actifs}
              hint="Tous les clubs du campus"
            />
            <StatCard
              icon="clubs"
              label="Étudiants inscrits"
              value={data.stats.etudiants}
              hint="Sur la plateforme EduLink"
              tone="navy"
            />
            <StatCard
              icon="checkCircle"
              label="Adhésions acceptées"
              value={data.stats.adhesions_acceptees}
              hint="Membres actifs des clubs"
              tone="cyan"
            />
          </div>

          <div className="grid grid--dashboard dashboard__organizer">
            <div className="stack">
              <DashboardChart
                title="La vie associative en chiffres"
                subtitle="Clubs, étudiants et adhésions du campus"
                variant="bars"
                items={[
                  { label: 'Clubs actifs', value: data.stats.clubs_actifs, tone: 'blue' },
                  { label: 'Étudiants inscrits', value: data.stats.etudiants, tone: 'coral' },
                  { label: 'Adhésions acceptées', value: data.stats.adhesions_acceptees, tone: 'cyan' },
                ]}
              />
              <Card className="dashboard-section tone-cyan">
                <div className="card__header">
                  <div>
                    <h2 className="card__title">Mon profil organisateur</h2>
                    <p className="card__subtitle">Les informations liées à votre compte</p>
                  </div>
                  <Link to="/profile">Modifier</Link>
                </div>
                <div className="card__body">
                  <div className="profile-inline">
                    <span className="stat-card__icon tone-cyan" aria-hidden="true">
                      <Icon name="briefcase" size={20} />
                    </span>
                    <div className="profile-inline__body">
                      <p className="profile-inline__name">{profilUtilisateur?.nom_complet}</p>
                      <p className="profile-inline__meta">
                        {profil?.fonction || 'Fonction non renseignée'} ·{' '}
                        {profil?.organisme || 'Organisme non renseigné'}
                        <Badge tone="cyan" dot>
                          Actif
                        </Badge>
                      </p>
                    </div>
                  </div>

                  <div className="field-divider" />

                  <div className="info-list">
                    <div className="info-row">
                      <span className="info-row__label">Email</span>
                      <span className="info-row__value">{profilUtilisateur?.email}</span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Téléphone</span>
                      <span className="info-row__value">
                        {profilUtilisateur?.telephone || '—'}
                      </span>
                    </div>
                    <div className="info-row">
                      <span className="info-row__label">Compte créé le</span>
                      <span className="info-row__value">
                        {formatDate(profilUtilisateur?.date_creation)}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            <Card className="dashboard-section tone-blue">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Fonctions disponibles</h2>
                  <p className="card__subtitle">Vos outils de gestion et d’échange</p>
                </div>
              </div>
              <div className="card__body">
                <div className="module-list">
                  <div className="module-item module-item--available tone-cyan">
                    <span className="module-item__icon" aria-hidden="true">
                      <Icon name="clubs" size={17} />
                    </span>
                    <div className="module-item__body">
                      <p className="module-item__title">
                        Vie associative <Badge tone="cyan">Disponible</Badge>
                      </p>
                      <p className="module-item__text">
                        Consultez les clubs actifs, leurs membres et leurs responsables.
                      </p>
                    </div>
                  </div>

                  {AVAILABLE_MODULES.map((module) => (
                    <Link to={module.to} className="module-item tone-coral" key={module.title}>
                      <span className="module-item__icon" aria-hidden="true">
                        <Icon name={module.icon} size={17} />
                      </span>
                      <div className="module-item__body">
                        <p className="module-item__title">
                          {module.title} <Badge tone="cyan">Disponible</Badge>
                        </p>
                        <p className="module-item__text">{module.text}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}
