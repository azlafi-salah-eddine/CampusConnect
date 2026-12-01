import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ClubLogo from '../../components/ClubLogo'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useAuth from '../../hooks/useAuth'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import useToast from '../../hooks/useToast'
import { requestJoin } from '../../services/adhesionService'
import { listClubs } from '../../services/clubService'
import { clubStatusMeta, statusMeta } from '../../utils/constants'

export default function ClubsPage() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const [clubs, setClubs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [filter, setFilter] = useState('tous')
  const [pagination, setPagination] = useState({ page: 1, per_page: 20 })
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 })
  const [counts, setCounts] = useState({ mes_clubs: 0, demandes_en_attente: 0 })
  const [joiningId, setJoiningId] = useState(null)
  const debouncedSearch = useDebouncedValue(search, 300)
  const isStudent = user?.role === 'etudiant'

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const result = await listClubs({ ...pagination, q: debouncedSearch || undefined,
        adhesion_statut: filter === 'mes-clubs' ? 'acceptee' : filter === 'en-attente' ? 'en_attente' : undefined })
      setClubs(result.clubs)
      setMeta(result.meta)
      setCounts(result.stats)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, filter, pagination])

  useEffect(() => {
    load()
  }, [load])

  const filteredClubs = clubs
  const selectFilter = (value) => {
    setFilter(value)
    setPagination((current) => ({ ...current, page: 1 }))
  }
  const changeSearch = (value) => {
    setSearch(value)
    setPagination((current) => ({ ...current, page: 1 }))
  }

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

  const pendingCount = counts.demandes_en_attente
  const myCount = counts.mes_clubs

  return (
    <div>
      <PageHeader
        eyebrow="Vie associative"
        title="Les clubs du campus"
        subtitle="Parcourez les clubs actifs, consultez leurs responsables et envoyez votre demande d’adhésion."
        actions={
          user?.role === 'administrateur' ? (
            <Link to="/admin/clubs" className="btn btn--primary">
              <Icon name="settings" size={16} />
              Gérer les clubs
            </Link>
          ) : isStudent ? (
            <Link to="/adhesions" className="btn btn--secondary">
              <Icon name="adhesions" size={16} />
              Mes adhésions
            </Link>
          ) : null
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

      <Card>
        <div className="toolbar">
          <div className="toolbar__left">
            <div className="search-field">
              <Icon name="search" size={17} />
              <input
                type="search"
                className="input"
                placeholder="Rechercher un club par nom…"
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                aria-label="Rechercher un club"
              />
            </div>
          </div>

          {isStudent ? (
            <div className="tabs" role="group" aria-label="Filtrer les clubs">
              <button
                type="button"
                className={`tab ${filter === 'tous' ? 'is-active' : ''}`.trim()}
                aria-pressed={filter === 'tous'}
                onClick={() => selectFilter('tous')}
              >
                Tous
              </button>
              <button
                type="button"
                className={`tab ${filter === 'mes-clubs' ? 'is-active' : ''}`.trim()}
                aria-pressed={filter === 'mes-clubs'}
                onClick={() => selectFilter('mes-clubs')}
              >
                Mes clubs<span className="tab__count">{myCount}</span>
              </button>
              <button
                type="button"
                className={`tab ${filter === 'en-attente' ? 'is-active' : ''}`.trim()}
                aria-pressed={filter === 'en-attente'}
                onClick={() => selectFilter('en-attente')}
              >
                En attente<span className="tab__count">{pendingCount}</span>
              </button>
            </div>
          ) : null}
        </div>

        <div className="card__body">
          {loading ? (
            <LoadingSpinner label="Chargement des clubs…" />
          ) : filteredClubs.length === 0 ? (
            <EmptyState
              icon="clubs"
              title={
                search ? 'Aucun club ne correspond à votre recherche' : 'Aucun club disponible'
              }
              description={
                search
                  ? 'Essayez un autre mot-clé ou affichez tous les clubs.'
                  : 'Les clubs actifs créés par l’administration apparaîtront ici.'
              }
              action={
                search ? (
                  <Button variant="secondary" size="sm" onClick={() => changeSearch('')}>
                    Effacer la recherche
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="club-grid">
              {filteredClubs.map((club) => {
                const statut = clubStatusMeta(club.statut)
                const adhesion = club.adhesion_statut ? statusMeta(club.adhesion_statut) : null

                return (
                  <article className="club-card" key={club.id_club}>
                    <div className="club-card__top">
                      <ClubLogo club={club} size="md" />
                      <Badge tone={statut.tone} dot>
                        {statut.label}
                      </Badge>
                    </div>

                    <div>
                      <h2 className="club-card__title">{club.nom}</h2>
                      <p className="club-card__description">
                        {club.description || 'Ce club n’a pas encore de description.'}
                      </p>
                    </div>

                    <div className="club-card__meta">
                      <span className="club-card__meta-item">
                        <Icon name="clubs" size={14} />
                        {club.membres_count} membre{club.membres_count > 1 ? 's' : ''}
                      </span>
                      <span className="club-card__meta-item">
                        <Icon name="shield" size={14} />
                        {club.responsable?.nom_complet || 'Responsable à désigner'}
                      </span>
                    </div>

                    <div className="club-card__footer">
                      <Link to={`/clubs/${club.id_club}`} className="btn btn--secondary btn--sm">
                        Voir détails
                      </Link>

                      {isStudent && adhesion ? (
                        <Badge tone={adhesion.tone} dot>
                          {adhesion.label}
                        </Badge>
                      ) : isStudent && club.peut_rejoindre ? (
                        <Button
                          size="sm"
                          icon="plus"
                          loading={joiningId === club.id_club}
                          onClick={() => handleJoin(club)}
                        >
                          Rejoindre
                        </Button>
                      ) : user?.role === 'administrateur' ? (
                        <Link to="/admin/clubs" className="btn btn--ghost btn--sm">
                          Gérer
                        </Link>
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
        <Pagination meta={meta} loading={loading} filters={pagination} filter={(key, value) => setPagination((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))} label="clubs" />
      </Card>
    </div>
  )
}
