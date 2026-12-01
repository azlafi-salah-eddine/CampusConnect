import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import Card from '../../components/Card'
import EmptyState from '../../components/EmptyState'
import Icon from '../../components/Icons'
import Input from '../../components/Input'
import ListToolbar from '../../components/ListToolbar'
import LoadingSpinner from '../../components/LoadingSpinner'
import LookupSelect from '../../components/LookupSelect'
import Modal from '../../components/Modal'
import OperationBadge from '../../components/OperationBadge'
import PageHeader from '../../components/PageHeader'
import Pagination from '../../components/Pagination'
import Select from '../../components/Select'
import useApiList from '../../hooks/useApiList'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import api from '../../services/api'
import { operationOptions } from '../../utils/operations'
import EquipmentEditor from './EquipmentEditor'
import ReservationForm from './ReservationForm'

export default function EquipmentPage() {
  const list = useApiList('/api/equipment')
  const { user } = useAuth()
  const toast = useToast()
  const categoryList = useApiList(user?.role === 'administrateur' ? '/api/categories' : null)
  const [editing, setEditing] = useState(null)
  const [reserving, setReserving] = useState(null)
  const [categoryEditing, setCategoryEditing] = useState(null)
  const [categoryName, setCategoryName] = useState('')
  const [categorySaving, setCategorySaving] = useState(false)
  const [categoryError, setCategoryError] = useState('')

  const saveCategory = async (event) => {
    event.preventDefault()
    if (!categoryEditing || !categoryName.trim()) return
    setCategorySaving(true)
    setCategoryError('')
    try {
      await api.patch(`/api/categories/${categoryEditing.id_categorie}`, { nom_categorie: categoryName.trim(), description: categoryEditing.description || '' })
      setCategoryEditing(null)
      await Promise.all([categoryList.refresh(), list.refresh()])
      toast.success('Catégorie modifiée')
    } catch (error) {
      setCategoryError(error.message)
    } finally {
      setCategorySaving(false)
    }
  }
  return <div className="stack">
    <PageHeader eyebrow="Ressources du campus" title="Matériel" subtitle="Consultez le matériel et sa disponibilité avant de réserver."
      actions={user.role === 'administrateur' ? <Button icon="plus" onClick={() => setEditing({})}>Ajouter du matériel</Button> : <Link className="btn btn--secondary" to="/reservations">Mes réservations</Link>} />
    {list.error ? <Alert variant="error">{list.error}</Alert> : null}
    <Card><ListToolbar list={list} placeholder="Rechercher du matériel…">
      <Select aria-label="Filtrer par état" placeholder="Tous les états" options={operationOptions(['disponible', 'maintenance', 'hors_service'])} containerClassName="filter-select"
        value={list.filters.etat || ''} onChange={(e) => list.filter('etat', e.target.value || undefined)} />
    </ListToolbar>
      <details className="list-filters"><summary>Filtrer par catégorie</summary>
        <LookupSelect endpoint="/api/categories" label="Catégorie" valueKey="id_categorie" labelKey="nom_categorie" value={list.filters.id_categorie} onChange={(value) => list.filter('id_categorie', value || undefined)} />
      </details>
      <div className="card__body">
        {list.loading ? <LoadingSpinner /> : !list.rows.length ? <EmptyState icon="briefcase" title="Aucun matériel" description="Aucune ressource ne correspond à votre recherche." /> :
          <div className="event-grid">{list.rows.map((item) => <article className="event-card" key={item.id_materiel}>
            <div className="event-card__top"><span className="event-card__icon tone-coral"><Icon name="briefcase" size={24} /></span><OperationBadge status={item.etat} /></div>
            <div><p className="event-card__club">{item.categorie?.nom_categorie}</p><h2 className="event-card__title"><Link to={'/materiel/' + item.id_materiel}>{item.nom}</Link></h2><p className="event-card__description">{item.description}</p></div>
            <p className="text-muted">{item.quantite_disponible} disponible(s) actuellement · {item.quantite_totale} au total</p>
            <div className="event-card__footer">
              <Link className="btn btn--secondary btn--sm" to={'/materiel/' + item.id_materiel}>Détails</Link>
              {item.permissions.reserver ? <Button size="sm" disabled={item.etat !== 'disponible'} onClick={() => setReserving(item)}>Réserver</Button> : null}
              {item.permissions.gerer ? <Button size="sm" variant="secondary" onClick={() => setEditing(item)}>Modifier</Button> : null}
            </div>
          </article>)}</div>}
      </div><Pagination {...list} label="matériels" />
    </Card>
    {editing ? <EquipmentEditor item={editing.id_materiel ? editing : null} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); toast.success('Matériel enregistré'); await list.refresh() }} /> : null}
    {reserving ? <ReservationForm item={reserving} onClose={() => setReserving(null)} onSaved={async () => { setReserving(null); toast.success('Demande de réservation envoyée'); await list.refresh() }} /> : null}
    {user.role === 'administrateur' ? <Card>
      <div className="card__header"><div><h2 className="card__title">Catégories de matériel</h2><p className="card__subtitle">Modifiez les libellés utilisés dans le catalogue.</p></div></div>
      <div className="card__body">
        {categoryList.error ? <Alert variant="error">{categoryList.error}</Alert> : null}
        {categoryList.loading ? <LoadingSpinner label="Chargement des catégories…" /> : <div className="club-mini-list">
          {categoryList.rows.map((category) => <div className="club-choice" key={category.id_categorie}>
            <span className="club-choice__body"><span className="club-mini__name">{category.nom_categorie}</span><span className="club-mini__meta">{category.description || 'Aucune description'}</span></span>
            <Button size="sm" variant="secondary" onClick={() => { setCategoryEditing(category); setCategoryName(category.nom_categorie); setCategoryError('') }}>Modifier</Button>
          </div>)}
        </div>}
        <Pagination {...categoryList} label="catégories" />
      </div>
    </Card> : null}
    {categoryEditing ? <Modal open onClose={categorySaving ? undefined : () => setCategoryEditing(null)} title="Modifier la catégorie">
      <form className="stack" onSubmit={saveCategory}>{categoryError ? <Alert variant="error">{categoryError}</Alert> : null}
        <Input label="Nom" required maxLength={150} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
        <div className="form-actions"><Button type="button" variant="secondary" onClick={() => setCategoryEditing(null)} disabled={categorySaving}>Annuler</Button><Button type="submit" loading={categorySaving}>Enregistrer</Button></div>
      </form>
    </Modal> : null}
  </div>
}
