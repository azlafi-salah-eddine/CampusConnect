import Button from './Button'
import Select from './Select'

export default function Pagination({ meta, loading, filters, filter, label = 'résultats' }) {
  const current = Number(meta.current_page || 1)
  const last = Number(meta.last_page || 1)
  return (
    <nav className="pagination" aria-label={'Pagination des ' + label}>
      <p className="pagination__info" aria-live="polite">
        {meta.total ? (meta.from || 1) + '–' + (meta.to || meta.total) + ' sur ' + meta.total + ' ' + label : 'Aucun résultat'}
      </p>
      <div className="pagination__controls">
        <div className="pagination__navigation">
          <Button size="sm" variant="secondary" icon="arrowLeft" disabled={loading || current <= 1} onClick={() => filter('page', current - 1)}>Précédent</Button>
          <span className="pagination__page mono">Page {current} / {last}</span>
          <Button size="sm" variant="secondary" iconRight="chevronRight" disabled={loading || current >= last} onClick={() => filter('page', current + 1)}>Suivant</Button>
        </div>
        <Select aria-label="Résultats par page" containerClassName="pagination__size" value={filters.per_page}
          onChange={(event) => filter('per_page', Number(event.target.value))}
          options={[10, 20, 50].map((value) => ({ value, label: value + ' / page' }))} />
      </div>
    </nav>
  )
}
