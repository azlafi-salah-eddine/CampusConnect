import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import DashboardWelcome from '../../components/DashboardWelcome'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import OperationBadge from '../../components/OperationBadge'
import useAuth from '../../hooks/useAuth'
import { getOrganizerDashboard } from '../../services/dashboardService'
import { formatDate, formatDateTime } from '../../utils/format'

const QUICK_LINKS = [
  { to: '/evenements', icon: 'calendar', title: 'Événements', text: 'Créer et suivre vos événements' },
  { to: '/clubs', icon: 'clubs', title: 'Clubs', text: 'Découvrir les clubs du campus' },
  { to: '/messages', icon: 'mail', title: 'Messagerie', text: 'Échanger avec les étudiants' },
  { to: '/notifications', icon: 'bell', title: 'Notifications', text: 'Suivre vos informations' },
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
  const upcoming = data?.operations?.evenements || []
  const notifications = data?.operations?.notifications || []

  return (
    <div className="stack dashboard">
      <DashboardWelcome
        user={profilUtilisateur}
        context={[profil?.fonction || 'Organisateur', profil?.organisme].filter(Boolean).join(' · ')}
        message="Publiez vos événements, suivez vos participants et échangez avec la communauté du campus."
      >
        <Link to="/evenements" className="btn btn--accent">
          <Icon name="calendar" size={16} />
          Voir les événements
        </Link>
        <Link to="/profile" className="btn btn--primary">
          <Icon name="profile" size={16} />
          Mon profil
        </Link>
      </DashboardWelcome>

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger votre espace"
          action={<Button variant="secondary" size="sm" onClick={load}>Réessayer</Button>}
        >
          {error}
        </Alert>
      ) : null}

      {loading && !data ? <LoadingSpinner label="Chargement de votre espace…" /> : null}

      {data ? (
        <>
          <nav className="quick-links quick-links--four" aria-label="Accès organisateur">
            {QUICK_LINKS.map((item) => (
              <Link key={item.to} to={item.to} className="quick-link">
                <span className="quick-link__icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span>
                <span className="quick-link__body">
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                </span>
                <Icon name="chevronRight" size={15} />
              </Link>
            ))}
          </nav>

          <div className="grid grid--dashboard">
            <Card className="dashboard-section">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Mes prochains événements</h2>
                  <p className="card__subtitle">Vos événements publiés à venir</p>
                </div>
                <Link to="/evenements">Tout voir</Link>
              </div>
              <div className="card__body">
                {upcoming.length === 0 ? (
                  <EmptyState icon="calendar" title="Aucun événement à venir" description="Publiez un événement depuis la page Événements pour le retrouver ici." />
                ) : (
                  <div className="simple-list">
                    {upcoming.map((event) => (
                      <Link className="simple-list__item" key={event.id_evenement} to={`/evenements/${event.id_evenement}`}>
                        <span className="simple-list__icon" aria-hidden="true"><Icon name="calendar" size={17} /></span>
                        <span className="simple-list__body">
                          <strong>{event.titre}</strong>
                          <small>{formatDate(event.date_debut)} · {event.heure_debut} · {event.lieu}</small>
                        </span>
                        <OperationBadge status={event.statut} />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            <Card className="dashboard-section">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Notifications récentes</h2>
                  <p className="card__subtitle">Les dernières informations reçues</p>
                </div>
                <Link to="/notifications">Tout voir</Link>
              </div>
              <div className="card__body">
                {notifications.length === 0 ? (
                  <EmptyState icon="bell" title="Aucune notification" description="Les informations importantes apparaîtront ici." />
                ) : (
                  <div className="activity-list">
                    {notifications.slice(0, 4).map((item) => (
                      <div className="activity-item" key={item.id_notification}>
                        <span className="activity-item__icon" aria-hidden="true"><Icon name="bell" size={16} /></span>
                        <div className="activity-item__body">
                          <p className="activity-item__title">{item.titre}</p>
                          <p className="activity-item__meta">{item.contenu}</p>
                          <p className="activity-item__meta">{formatDateTime(item.date_creation)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  )
}
