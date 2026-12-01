import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import LoadingSpinner from '../../components/LoadingSpinner'
import OperationBadge from '../../components/OperationBadge'
import PageHeader from '../../components/PageHeader'
import useApiRecord from '../../hooks/useApiRecord'
import useToast from '../../hooks/useToast'
import EquipmentEditor from './EquipmentEditor'
import ReservationForm from './ReservationForm'

export default function EquipmentDetailsPage() {
  const { materialId } = useParams()
  const record = useApiRecord('/api/equipment/' + materialId)
  const [editing, setEditing] = useState(false)
  const [reserving, setReserving] = useState(false)
  const toast = useToast()
  if (record.loading && !record.data) return <LoadingSpinner />
  if (record.error || !record.data) return <Alert variant="error" title="Matériel indisponible">{record.error}</Alert>
  const item = record.data
  return <div className="stack">
    <Link className="btn btn--ghost operations-back" to="/materiel">← Catalogue de matériel</Link>
    <PageHeader eyebrow={item.categorie?.nom_categorie} title={item.nom} subtitle="Disponibilité et réservation"
      actions={item.permissions.gerer ? <Button variant="secondary" onClick={() => setEditing(true)}>Modifier</Button> : null} />
    <Card padded><div className="stack">
      <div><OperationBadge status={item.etat} /></div>
      <p className="event-description">{item.description || 'Aucune description supplémentaire.'}</p>
      <p className="text-muted">{item.quantite_totale} unité(s) au total · {item.quantite_disponible} disponible(s) actuellement.</p>
      {item.permissions.reserver ? <div><Button disabled={item.etat !== 'disponible'} onClick={() => setReserving(true)}>Choisir une période et réserver</Button></div> : null}
    </div></Card>
    {editing ? <EquipmentEditor item={item} onClose={() => setEditing(false)} onSaved={async () => { setEditing(false); await record.refresh() }} /> : null}
    {reserving ? <ReservationForm item={item} onClose={() => setReserving(false)} onSaved={async () => { setReserving(false); toast.success('Demande de réservation envoyée'); await record.refresh() }} /> : null}
  </div>
}
