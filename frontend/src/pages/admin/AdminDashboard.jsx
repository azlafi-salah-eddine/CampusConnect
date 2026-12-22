import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import DashboardWelcome from '../../components/DashboardWelcome'
import DataTable from '../../components/DataTable'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import useAuth from '../../hooks/useAuth'
import { getAdminDashboard } from '../../services/dashboardService'
import { clubStatusMeta } from '../../utils/constants'
import { formatDate, formatDateTime } from '../../utils/format'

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

  const stats = data?.stats

  const quickLinks = [
    { to: '/admin/utilisateurs', icon: 'user', title: 'Utilisateurs', text: 'Comptes et rôles' },
    { to: '/admin/organisateurs', icon: 'briefcase', title: 'Demandes organisateurs', text: 'Validation des inscriptions', badge: stats?.demandes_organisateurs_en_attente },
    { to: '/admin/clubs', icon: 'settings', title: 'Clubs', text: 'Créer et modifier les clubs' },
    { to: '/admin/responsables', icon: 'shield', title: 'Responsables', text: 'Désignation des responsables' },
    { to: '/admin/filieres', icon: 'graduation', title: 'Filières', text: 'Catalogue universitaire' },
  ]

  const clubColumns = [
    {
      key: 'nom',
      label: 'Club',
      render: (club) => (
        <div className="data-table__main">
          <ClubLogo club={club} size="sm" />
          <div>
            <Link to={`/clubs/${club.id_club}`} className="data-table__name">{club.nom}</Link>
            <p className="data-table__meta">{club.membres_count} membre{club.membres_count > 1 ? 's' : ''}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'statut',
      width: '17%',
      label: 'Statut',
      render: (club) => {
        const meta = clubStatusMeta(club.statut)
        return <Badge tone={meta.tone} dot>{meta.label}</Badge>
      },
    },
    {
      key: 'responsable',
      label: 'Responsable',
      render: (club) => club.responsable?.nom_complet || <span className="text-soft">Non désigné</span>,
    },
    {
      key: 'date_creation',
      width: '19%',
      label: 'Créé le',
      render: (club) => formatDate(club.date_creation),
    },
  ]

  return (
    <div className="stack dashboard">
      <DashboardWelcome
        user={user}
        context="Administration EduLink"
        message="Gérez les comptes, les clubs et les demandes de votre campus depuis un espace simple et clair."
      >
        <Link to="/admin/utilisateurs" className="btn btn--accent">
          <Icon name="user" size={16} />
          Gérer les utilisateurs
        </Link>
        <Link to="/admin/clubs" className="btn btn--primary">
          <Icon name="settings" size={16} />
          Gérer les clubs
        </Link>
      </DashboardWelcome>

      {error ? (
        <Alert
          variant="error"
          title="Impossible de charger le tableau de bord"
          action={<Button variant="secondary" size="sm" onClick={load}>Réessayer</Button>}
        >
          {error}
        </Alert>
      ) : null}

      {loading && !data ? <LoadingSpinner label="Chargement…" /> : null}

      {data ? (
        <>
          <div className="dashboard-summary" role="list" aria-label="Aperçu de la plateforme">
            <div role="listitem"><span>Utilisateurs</span><strong>{stats.utilisateurs}</strong></div>
            <div role="listitem"><span>Étudiants</span><strong>{stats.etudiants}</strong></div>
            <div role="listitem"><span>Clubs actifs</span><strong>{stats.clubs_actifs}</strong></div>
            <div role="listitem"><span>Demandes en attente</span><strong>{stats.demandes_en_attente}</strong></div>
            <div role="listitem"><span>Organisateurs à valider</span><strong>{stats.demandes_organisateurs_en_attente}</strong></div>
          </div>

          <nav className="quick-links" aria-label="Gestion administrateur">
            {quickLinks.map((item) => (
              <Link key={item.to} to={item.to} className="quick-link">
                <span className="quick-link__icon" aria-hidden="true"><Icon name={item.icon} size={18} /></span>
                <span className="quick-link__body">
                  <strong>{item.title}</strong>
                  <small>{item.text}</small>
                </span>
                {item.badge > 0 ? <Badge tone="coral">{item.badge}</Badge> : <Icon name="chevronRight" size={15} />}
              </Link>
            ))}
          </nav>

          <div className="grid grid--dashboard">
            <Card className="dashboard-section">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Clubs récents</h2>
                  <p className="card__subtitle">Les derniers clubs créés sur la plateforme</p>
                </div>
                <Link to="/admin/clubs">Gérer</Link>
              </div>
              <div className="card__body card__body--flush">
                <DataTable
                  label="Clubs récents"
                  columns={clubColumns}
                  rows={data.clubs_recents}
                  rowKey="id_club"
                  loading={false}
                  empty={{
                    icon: 'building',
                    title: 'Aucun club pour le moment',
                    description: 'Créez le premier club depuis la page de gestion des clubs.',
                  }}
                />
              </div>
            </Card>

            <Card className="dashboard-section">
              <div className="card__header">
                <div>
                  <h2 className="card__title">Demandes d’adhésion en attente</h2>
                  <p className="card__subtitle">Les plus anciennes à traiter</p>
                </div>
              </div>
              <div className="card__body">
                {data.demandes_recentes.length === 0 ? (
                  <EmptyState icon="checkCircle" title="Aucune demande en attente" description="Toutes les demandes d’adhésion ont été traitées." />
                ) : (
                  <div className="activity-list">
                    {data.demandes_recentes.map((demande) => (
                      <div className="activity-item" key={demande.id_adhesion}>
                        <span className="activity-item__icon activity-item__icon--en_attente" aria-hidden="true">
                          <Icon name="clock" size={16} />
                        </span>
                        <div className="activity-item__body">
                          <p className="activity-item__title">{demande.etudiant?.nom_complet || 'Étudiant'}</p>
                          <p className="activity-item__meta">
                            <span>{demande.club?.nom}</span>
                            <span className="activity-item__dot" aria-hidden="true" />
                            <span>{formatDateTime(demande.date_demande)}</span>
                          </p>
                        </div>
                        <Link to={`/clubs/${demande.club?.id_club}`} className="btn btn--ghost btn--sm">Voir</Link>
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
