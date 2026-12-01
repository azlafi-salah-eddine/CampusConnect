import { useId } from 'react'
import useApiList from '../hooks/useApiList'

export default function LookupSelect({ endpoint, label, value, onChange, valueKey, labelKey, required = false, selectedLabel }) {
  const id = useId()
  const list = useApiList(endpoint)
  const found = list.rows.some((row) => String(row[valueKey]) === String(value))
  return (
    <div className="field lookup-select">
      <label className="field__label" htmlFor={id}>{label}{required ? <span> *</span> : null}</label>
      <input className="input" type="search" aria-label={'Rechercher : ' + label} placeholder="Rechercher une option…"
        value={list.filters.q} onChange={(event) => list.filter('q', event.target.value)} />
      <select id={id} className="select" required={required} value={value || ''} onChange={(event) => onChange(event.target.value)}>
        <option value="">Sélectionner…</option>
        {value && !found ? <option value={value}>{selectedLabel || 'Sélection actuelle (#' + value + ')'}</option> : null}
        {list.rows.map((row) => <option key={row[valueKey]} value={row[valueKey]}>{row[labelKey]}</option>)}
      </select>
      {list.error ? <p className="field__error">{list.error}</p> : null}
      {Number(list.meta.last_page) > 1 ? <div className="row">
        <button type="button" className="btn btn--ghost btn--sm" disabled={list.loading || list.filters.page <= 1} onClick={() => list.filter('page', list.filters.page - 1)}>Précédentes</button>
        <span className="text-muted">Page {list.meta.current_page}</span>
        <button type="button" className="btn btn--ghost btn--sm" disabled={list.loading || list.filters.page >= list.meta.last_page} onClick={() => list.filter('page', list.filters.page + 1)}>Suivantes</button>
      </div> : null}
    </div>
  )
}
