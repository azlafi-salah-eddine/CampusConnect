import Icon from './Icons'
import Select from './Select'

export default function ListToolbar({ list, placeholder = 'Rechercher…', statuses, children }) {
  return (
    <div className="toolbar">
      <div className="toolbar__left">
        <div className="search-field">
          <Icon name="search" size={17} />
          <input type="search" className="input" value={list.filters.q} onChange={(event) => list.filter('q', event.target.value)}
            placeholder={placeholder} aria-label={placeholder} />
        </div>
        {statuses ? <Select aria-label="Filtrer par statut" containerClassName="filter-select" value={list.filters.statut || ''}
          onChange={(event) => list.filter('statut', event.target.value)} placeholder="Tous les statuts" options={statuses} /> : null}
        {children}
      </div>
    </div>
  )
}
