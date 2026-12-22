import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { requestJoin } from '../../services/adhesionService'
import { getStudentDashboard } from '../../services/dashboardService'
import { statusMeta } from '../../utils/constants'
import { formatDate, formatDateTime } from '../../utils/format'
import { interestLabel } from '../../utils/interests'

function eventDateParts(value) {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return { day: '—', month: '' }

  return {
    day: String(date.getDate()).padStart(2, '0'),
    month: date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
  }
}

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
      toast.success('Demande envoyée', `Votre demande pour « ${club.nom} » est en attente de validation.`)
      await load()
    } catch (err) {
      toast.error('Demande impossible', err.message)
    } finally {
      setJoiningId(null)
    }
  }

  const profil = user?.profil
  const interests = profil?.interests || []
  const context = profil?.filiere || ''
  const clubs = data?.clubs_disponibles || []
  const myClubs = clubs.filter((club) => club.adhesion_statut === 'acceptee' || club.adhesion_statut === 'en_attente')
  const suggestions = clubs.filter((club) => club.adhesion_statut !== 'acceptee' && club.adhesion_statut !== 'en_attente').slice(0, 4)
  const upcoming = data?.operations?.evenements || []
  const activities = data?.activites_recentes || []

  return (
    <div className="stack student-home">
      <header className="student-hero">
        <div className="student-hero__copy">
          <p className="student-hero__eyebrow">{context || 'Votre campus EduLink'}</p>
          <h1>Bonjour, {user?.prenom}</h1>
          <p className="student-hero__lead">
            Découvrez les clubs et les événements qui animent votre campus, et retrouvez vos démarches en un coup d’œil.
          </p>
          {interests.length > 0 ? (
            <div className="student-hero__interests">
              <span>Vos centres d’intérêt</span>
              <div className="chip-row">
                {interests.map((value) => <span className="chip" key={value}>{interestLabel(value)}</span>)}
              </div>
            </div>
          ) : null}
          <div className="student-hero__actions">
            <Link to="/clubs" className="btn btn--primary">
              <Icon name="clubs" size={16} />
              Explorer les clubs
            </Link>
            <Link to="/evenements" className="btn btn--secondary">
              <Icon name="calendar" size={16} />
              Voir les événements
            </Link>
          </div>
        </div>
        <nav className="student-hero__shortcuts" aria-label="Accès rapides">
          <Link to="/adhesions">
            <span className="student-hero__shortcut-icon"><Icon name="adhesions" size={18} /></span>
            <span><strong>Mes adhésions</strong><small>Suivi de mes demandes</small></span>
            <Icon name="chevronRight" size={16} />
          </Link>
          <Link to="/inscriptions">
            <span className="student-hero__shortcut-icon"><Icon name="calendar" size={18} /></span>
            <span><strong>Mes inscriptions</strong><small>Mes événements</small></span>
            <Icon name="chevronRight" size={16} />
          </Link>
        </nav>
      </header>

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
          <section className="student-section" aria-labelledby="student-events-title">
            <div className="section-title">
              <div>
                <h2 id="student-events-title">Prochains événements</h2>
                <p className="section-subtitle">Les rendez-vous publiés sur le campus</p>
              </div>
              <Link to="/evenements">Tout voir</Link>
            </div>
            {upcoming.length === 0 ? (
              <Card padded>
                <EmptyState icon="calendar" title="Aucun événement à venir" description="Les prochains événements publiés apparaîtront ici." />
              </Card>
            ) : (
              <div className="student-events">
                {upcoming.map((event) => {
                  const parts = eventDateParts(event.date_debut)
                  return (
                    <Link key={event.id_evenement} to={`/evenements/${event.id_evenement}`} className="student-event">
                      <span className="student-event__date" aria-hidden="true">
                        <strong>{parts.day}</strong>
                        <small>{parts.month}</small>
                      </span>
                      <span className="student-event__body">
                        <strong>{event.titre}</strong>
                        <small>{formatDate(event.date_debut)} · {event.heure_debut} · {event.lieu}</small>
                      </span>
                      <Icon name="chevronRight" size={17} />
                    </Link>
                  )
                })}
              </div>
            )}
          </section>

          <section className="student-section" aria-labelledby="student-clubs-title">
            <div className="section-title">
              <div>
                <h2 id="student-clubs-title">Clubs à découvrir</h2>
                <p className="section-subtitle">Trouvez une communauté qui vous ressemble</p>
              </div>
              <Link to="/clubs">Tous les clubs</Link>
            </div>
            {suggestions.length === 0 ? (
              <Card padded>
                <EmptyState
                  icon="clubs"
                  title="Vous suivez déjà les clubs disponibles"
                  description="D’autres clubs seront proposés dès leur création."
                  action={<Link to="/clubs" className="btn btn--secondary btn--sm">Voir tous les clubs</Link>}
                />
              </Card>
            ) : (
              <div className="discover-grid">
                {suggestions.map((club) => (
                  <article className="discover-club" key={club.id_club}>
                    <div className="discover-club__head">
                      <ClubLogo club={club} size="md" />
                      <div>
                        <Link to={`/clubs/${club.id_club}`} className="discover-club__name">{club.nom}</Link>
                        <p className="discover-club__meta">
                          {club.membres_count} membre{club.membres_count > 1 ? 's' : ''}
                          {club.responsable?.nom_complet ? ` · ${club.responsable.nom_complet}` : ''}
                        </p>
                      </div>
                    </div>
                    <p className="discover-club__text">{club.description || 'Ce club n’a pas encore de description.'}</p>
                    <div className="discover-club__actions">
                      <Link to={`/clubs/${club.id_club}`} className="btn btn--ghost btn--sm">Découvrir</Link>
                      {club.peut_rejoindre ? (
                        <Button size="sm" icon="plus" loading={joiningId === club.id_club} onClick={() => handleJoin(club)}>
                          Rejoindre
                        </Button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>


          <div className="student-home__grid">
            <Card className="student-panel">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Mes clubs</h2>
                  <p className="card__subtitle">Vos adhésions et demandes en cours</p>
                </div>
                <Link to="/adhesions">Gérer</Link>
              </div>
              <div className="card__body">
                {myClubs.length === 0 ? (
                  <EmptyState icon="clubs" title="Aucun club pour le moment" description="Rejoignez un club depuis la liste des clubs du campus." />
                ) : (
                  <div className="student-list">
                    {myClubs.map((club) => {
                      const meta = statusMeta(club.adhesion_statut)
                      return (
                        <Link to={`/clubs/${club.id_club}`} className="student-list__item" key={club.id_club}>
                          <ClubLogo club={club} size="sm" />
                          <span className="student-list__body">
                            <strong>{club.nom}</strong>
                            <small>{club.membres_count} membre{club.membres_count > 1 ? 's' : ''}</small>
                          </span>
                          <Badge tone={meta.tone} dot>{meta.label}</Badge>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            </Card>

            <Card className="student-panel">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Activités récentes</h2>
                  <p className="card__subtitle">Vos dernières démarches</p>
                </div>
                <Link to="/participations">Historique</Link>
              </div>
              <div className="card__body">
                {activities.length === 0 ? (
                  <EmptyState icon="clock" title="Aucune activité" description="Vos demandes d’adhésion apparaîtront ici." />
                ) : (
                  <div className="activity-list">
                    {activities.map((activite) => {
                      const meta = statusMeta(activite.statut)
                      return (
                        <div className="activity-item" key={activite.id}>
                          <span className={`activity-item__icon activity-item__icon--${activite.statut}`} aria-hidden="true">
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
          </div>
        </>
      ) : null}
    </div>
  )
}
