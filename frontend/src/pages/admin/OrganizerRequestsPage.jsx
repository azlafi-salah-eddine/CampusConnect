import { useCallback, useEffect, useState } from 'react'
import Alert from '../../components/Alert'
import Avatar from '../../components/Avatar'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import Card from '../../components/Card'
import DataTable from '../../components/DataTable'
import Icon from '../../components/Icons'
import Modal from '../../components/Modal'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import useToast from '../../hooks/useToast'
import {
  approveOrganizerRequest,
  getOrganizerRequest,
  listOrganizerRequests,
  rejectOrganizerRequest,
} from '../../services/organizerRequestService'
import { formatDateTime } from '../../utils/format'

const EMPTY_FILTERS = { q: '', statut: 'pending', page: 1, per_page: 10 }
const EMPTY_META = { current_page: 1, last_page: 1, per_page: 10, total: 0, from: null, to: null }

const STATUS_META = {
  pending: { label: 'En attente', tone: 'coral' },
  approved: { label: 'Acceptée', tone: 'cyan' },
  rejected: { label: 'Refusée', tone: 'navy' },
}

const TABS = [
  { value: 'pending', label: 'En attente' },
  { value: 'approved', label: 'Acceptées' },
  { value: 'rejected', label: 'Refusées' },
  { value: '', label: 'Toutes' },
]

export default function OrganizerRequestsPage() {
  const toast = useToast()
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const debouncedQuery = useDebouncedValue(filters.q, 350)
  const [requests, setRequests] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState(null)
  const [step, setStep] = useState('view')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await listOrganizerRequests({
        q: debouncedQuery || undefined,
        statut: filters.statut || undefined,
        page: filters.page,
        per_page: filters.per_page,
      })
      setRequests(data.requests || [])
      setMeta(data.meta || EMPTY_META)
      setCounts(data.counts || { pending: 0, approved: 0, rejected: 0 })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [debouncedQuery, filters.statut, filters.page, filters.per_page])

  useEffect(() => {
    const timer = window.setTimeout(load, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: 1 }))
  const changePage = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))
  const resetFilters = () => setFilters(EMPTY_FILTERS)

  const closeDetail = () => {
    if (busy) return
    setDetail(null)
    setStep('view')
    setReason('')
  }

  const openDetail = async (row) => {
    setStep('view')
    setReason('')
    try {
      setDetail(await getOrganizerRequest(row.id))
    } catch (err) {
      toast.error('Ouverture impossible', err.message)
    }
  }

  const confirmDecision = async () => {
    if (!detail) return
    setBusy(true)
    try {
      const result = step === 'approve'
        ? await approveOrganizerRequest(detail.id)
        : await rejectOrganizerRequest(detail.id, reason.trim())
      toast.success(step === 'approve' ? 'Demande acceptée' : 'Demande refusée', result.message)
      setDetail(null)
      setStep('view')
      setReason('')
      await load()
    } catch (err) {
      toast.error('Action impossible', err.message)
      if (err.errors?.request) {
        closeDetail()
        setBusy(false)
        await load()
        return
      }
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    {
      key: 'demandeur',
      label: 'Demandeur',
      render: (row) => (
        <div className="data-table__main">
          <Avatar name={row.nom_complet} size="sm" />
          <div>
            <p className="data-table__name">{row.nom_complet}</p>
            <p className="data-table__meta">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'fonction',
      label: 'Fonction / Organisme',
      render: (row) => (
        <div>
          <p className="data-table__name">{row.fonction || '—'}</p>
          <p className="data-table__meta">{row.organisme || '—'}</p>
        </div>
      ),
    },
    {
      key: 'email_verified_at',
      label: 'Email vérifié',
      render: (row) => formatDateTime(row.email_verified_at),
    },
    {
      key: 'statut',
      label: 'Statut',
      render: (row) => {
        const metaStatus = STATUS_META[row.statut] || { label: row.statut, tone: 'muted' }
        return <Badge tone={metaStatus.tone} dot>{metaStatus.label}</Badge>
      },
    },
    {
      key: 'actions',
      align: 'end',
      label: 'Actions',
      render: (row) => (
        <Button size="sm" variant="secondary" icon="eye" onClick={() => openDetail(row)}>
          Examiner
        </Button>
      ),
    },
  ]

  const total = counts.pending + counts.approved + counts.rejected
  const statusMeta = detail ? (STATUS_META[detail.statut] || { label: detail.statut, tone: 'muted' }) : null

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Administration"
        title="Demandes d’inscription organisateur"
        subtitle="Vérifiez les demandes reçues après validation de l’email, puis acceptez-les ou refusez-les."
      />

      {error ? (
        <Alert
          variant="error"
          title="Chargement impossible"
          action={<Button variant="secondary" size="sm" onClick={load}>Réessayer</Button>}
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
                placeholder="Rechercher un nom ou un email…"
                value={filters.q}
                onChange={(event) => updateFilter('q', event.target.value)}
                aria-label="Rechercher une demande"
              />
            </div>
          </div>
          <div className="tabs" role="tablist" aria-label="Filtrer les demandes par statut">
            {TABS.map((tab) => (
              <button
                key={tab.value || 'all'}
                type="button"
                role="tab"
                aria-selected={filters.statut === tab.value}
                className={`tab ${filters.statut === tab.value ? 'is-active' : ''}`.trim()}
                onClick={() => updateFilter('statut', tab.value)}
              >
                {tab.label}
                <span className="tab__count">
                  {tab.value === 'pending' ? counts.pending : tab.value === 'approved' ? counts.approved : tab.value === 'rejected' ? counts.rejected : total}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="card__body card__body--flush">
          <DataTable
            label="Demandes d’inscription organisateur"
            columns={columns}
            rows={requests}
            rowKey="id"
            loading={loading}
            loadingLabel="Chargement des demandes…"
            empty={{
              icon: 'briefcase',
              title: 'Aucune demande',
              description: filters.statut === 'pending'
                ? 'Aucune demande en attente de validation.'
                : 'Aucune demande ne correspond à ces critères.',
              action: filters.q ? <Button size="sm" variant="secondary" onClick={resetFilters}>Réinitialiser les filtres</Button> : null,
            }}
          />
        </div>
        <Pagination meta={meta} loading={loading} filters={filters} filter={changePage} label="demandes" />
      </Card>


      {detail ? (
        <Modal
          open
          onClose={closeDetail}
          size="lg"
          title={`Demande de ${detail.nom_complet}`}
          subtitle={detail.email}
          footer={
            detail.statut !== 'pending' ? (
              <Button variant="secondary" onClick={closeDetail} disabled={busy}>Fermer</Button>
            ) : step === 'view' ? (
              <>
                <Button variant="secondary" onClick={closeDetail} disabled={busy}>Fermer</Button>
                <Button variant="danger" onClick={() => setStep('reject')} disabled={busy}>Refuser</Button>
                <Button icon="check" onClick={() => setStep('approve')} disabled={busy}>Accepter</Button>
              </>
            ) : step === 'approve' ? (
              <>
                <Button variant="secondary" onClick={() => setStep('view')} disabled={busy}>Retour</Button>
                <Button icon="check" loading={busy} onClick={confirmDecision}>Confirmer l’acceptation</Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setStep('view')} disabled={busy}>Retour</Button>
                <Button variant="danger-solid" loading={busy} onClick={confirmDecision}>Confirmer le refus</Button>
              </>
            )
          }
        >
          {step === 'approve' ? (
            <Alert variant="info" title="Accepter cette demande">
              Le compte organisateur sera créé immédiatement avec l’adresse et le mot de passe choisis par le demandeur.
              Un email d’acceptation lui sera envoyé.
            </Alert>
          ) : null}
          {step === 'reject' ? (
            <Alert variant="warning" title="Refuser cette demande">
              Aucun compte ne sera créé. Le demandeur recevra un email l’informant du refus.
            </Alert>
          ) : null}

          <div className="request-detail stack">
            <div className="info-list">
              <div className="info-row">
                <span className="info-row__label">Email</span>
                <span className="info-row__value">{detail.email}</span>
              </div>
              <div className="info-row">
                <span className="info-row__label">Fonction</span>
                <span className="info-row__value">{detail.fonction || '—'}</span>
              </div>
              <div className="info-row">
                <span className="info-row__label">Organisme</span>
                <span className="info-row__value">{detail.organisme || '—'}</span>
              </div>
              <div className="info-row">
                <span className="info-row__label">Email vérifié le</span>
                <span className="info-row__value">{formatDateTime(detail.email_verified_at)}</span>
              </div>
              <div className="info-row">
                <span className="info-row__label">Demande envoyée le</span>
                <span className="info-row__value">{formatDateTime(detail.created_at)}</span>
              </div>
              <div className="info-row">
                <span className="info-row__label">Statut</span>
                <span className="info-row__value"><Badge tone={statusMeta.tone} dot>{statusMeta.label}</Badge></span>
              </div>
              {detail.decided_at ? (
                <div className="info-row">
                  <span className="info-row__label">Décision</span>
                  <span className="info-row__value">
                    {formatDateTime(detail.decided_at)}{detail.decided_by ? ` · ${detail.decided_by}` : ''}
                  </span>
                </div>
              ) : null}
              {detail.rejection_reason ? (
                <div className="info-row">
                  <span className="info-row__label">Motif du refus</span>
                  <span className="info-row__value">{detail.rejection_reason}</span>
                </div>
              ) : null}
            </div>

            {step === 'reject' ? (
              <label className="field">
                <span className="field__label">Motif du refus (facultatif)</span>
                <textarea
                  className="textarea"
                  value={reason}
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Expliquez brièvement la raison du refus…"
                  disabled={busy}
                />
                <span className="field__hint">{reason.length}/500 caractères</span>
              </label>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}
