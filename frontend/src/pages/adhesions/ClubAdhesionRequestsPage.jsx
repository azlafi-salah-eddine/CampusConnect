import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import ConfirmationDialog from '../../components/ConfirmationDialog'
import DataTable from '../../components/DataTable'
import Icon from '../../components/Icons'
import LoadingSpinner from '../../components/LoadingSpinner'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import { decideAdhesion, getClubRequests } from '../../services/adhesionService'
import { statusMeta } from '../../utils/constants'
import { formatDateTime } from '../../utils/format'

const FILTERS = [
  { key: 'en_attente', label: 'En attente' },
  { key: 'acceptee', label: 'Acceptées' },
  { key: 'refusee', label: 'Refusées' },
  { key: 'quitte', label: 'Quittées' },
  { key: 'toutes', label: 'Toutes' },
]

export default function ClubAdhesionRequestsPage() {
  const { clubId } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('en_attente')
  const [pagination, setPagination] = useState({ page: 1, per_page: 20 })
  const [decision, setDecision] = useState(null)
  const [processing, setProcessing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      setData(await getClubRequests(clubId, { ...pagination, statut: filter === 'toutes' ? undefined : filter }))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [clubId, filter, pagination])

  useEffect(() => {
    load()
  }, [load])

  const handleDecision = async () => {
    if (!decision) return

    setProcessing(true)

    try {
      await decideAdhesion(decision.adhesion.id_adhesion, decision.statut)
      setDecision(null)
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setProcessing(false)
    }
  }

  const demandes = data?.demandes || []

  const counts = data?.counts || {}

  const columns = [
    {
      key: 'etudiant',
      label: 'Étudiant',
      render: (demande) => (
        <div className="data-table__main">
          <Avatar src={demande.etudiant?.photo_profil} name={demande.etudiant?.nom_complet} size="sm" />
          <div>
            <p className="data-table__name">{demande.etudiant?.nom_complet}</p>
            <p className="data-table__meta">
              {[demande.etudiant?.CNE ? `CNE ${demande.etudiant.CNE}` : null, demande.etudiant?.email]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'filiere',
      label: 'Filière / Niveau',
      render: (demande) => (
        <>
          <p className="data-table__name" style={{ fontWeight: 500 }}>
            {demande.etudiant?.filiere || '—'}
          </p>
          <p className="data-table__meta">{demande.etudiant?.niveau || 'Niveau non renseigné'}</p>
        </>
      ),
    },
    {
      key: 'date_demande',
      width: '17%',
      label: 'Demandé le',
      render: (demande) => formatDateTime(demande.date_demande),
    },
    {
      key: 'statut',
      label: 'Statut',
      render: (demande) => {
        const meta = statusMeta(demande.statut)

        return (
          <Badge tone={meta.tone} dot>
            {meta.label}
          </Badge>
        )
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      width: '24%',
      render: (demande) =>
        demande.statut === 'en_attente' ? (
          <div className="data-table__actions">
            <Button
              size="sm"
              variant="soft"
              icon="check"
              onClick={() => setDecision({ adhesion: demande, statut: 'acceptee' })}
            >
              Accepter
            </Button>
            <Button
              size="sm"
              variant="danger"
              icon="close"
              onClick={() => setDecision({ adhesion: demande, statut: 'refusee' })}
            >
              Refuser
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <div className="stack">
      <div>
        <Link to={`/clubs/${clubId}`} className="btn btn--ghost btn--sm">
          <Icon name="arrowLeft" size={15} />
          Retour au club
        </Link>
      </div>

      <PageHeader
        eyebrow="Adhésions"
        title={data?.club?.nom ? `Demandes · ${data.club.nom}` : 'Demandes d’adhésion'}
        subtitle="Acceptez ou refusez les candidatures. Les étudiants concernés sont notifiés automatiquement."
        actions={
          <Link to={`/clubs/${clubId}`} className="btn btn--secondary">
            <Icon name="clubs" size={16} />
            Voir le club
          </Link>
        }
      />

      {error ? (
        <Alert
          variant="error"
          title="Impossible de traiter cette demande"
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Recharger
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <LoadingSpinner label="Chargement des demandes…" />
      ) : data ? (
        <>
          {!data.club.responsable ? (
            <Alert variant="info" title="Phase initiale du club">
              Ce club n’a pas encore de responsable actif. L’administrateur peut approuver une
              première adhésion, puis désigner ce membre comme responsable. La gestion reviendra
              ensuite au responsable du club.
            </Alert>
          ) : null}

          <Card>
            <div className="toolbar">
              <div className="toolbar__left">
                <div className="tabs" role="group" aria-label="Filtrer les demandes">
                  {FILTERS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`tab ${filter === item.key ? 'is-active' : ''}`.trim()}
                      aria-pressed={filter === item.key}
                      onClick={() => { setFilter(item.key); setPagination((current) => ({ ...current, page: 1 })) }}
                    >
                      {item.label}
                      <span className="tab__count">{counts[item.key] || 0}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <DataTable
              label="Demandes d’adhésion au club"
              columns={columns}
              rows={demandes}
              rowKey="id_adhesion"
              empty={{
                icon: 'adhesions',
                title:
                  filter === 'en_attente'
                    ? 'Aucune demande en attente'
                    : 'Aucune demande dans cette catégorie',
                description:
                  filter === 'en_attente'
                    ? 'Les nouvelles demandes d’adhésion apparaîtront ici.'
                    : 'Changez de filtre pour consulter l’historique.',
              }}
            />
            <Pagination meta={data.meta} loading={loading} filters={pagination}
              filter={(key, value) => setPagination((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))} label="adhésions" />
          </Card>
        </>
      ) : null}

      <ConfirmationDialog
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        onConfirm={handleDecision}
        loading={processing}
        tone={decision?.statut === 'refusee' ? 'danger' : 'primary'}
        title={decision?.statut === 'acceptee' ? 'Accepter cette demande ?' : 'Refuser cette demande ?'}
        confirmLabel={decision?.statut === 'acceptee' ? 'Accepter' : 'Refuser'}
        description={
          decision
            ? `${decision.adhesion.etudiant?.nom_complet} sera ${decision.statut === 'acceptee' ? 'membre du club' : 'notifié du refus'}. L’historique de la demande sera conservé.`
            : ''
        }
      />
    </div>
  )
}
