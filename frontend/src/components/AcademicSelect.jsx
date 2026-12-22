import useApiRecord from '../hooks/useApiRecord'
import Select from './Select'

const catalogues = {
  filieres: { label: 'Filière', key: 'id_filiere', name: 'filiere', placeholder: 'Choisir une filière', current: 'filière actuelle' },
}

export default function AcademicSelect({ kind, current, error, ...props }) {
  const config = catalogues[kind]
  const { data, loading, error: loadError, refresh } = useApiRecord('/api/public/' + kind)
  const options = (data || []).map((item) => ({ value: item[config.key], label: item.nom }))
  if (current?.[config.key] && !options.some((item) => item.value === current[config.key])) {
    options.unshift({ value: current[config.key], label: `${current[config.name]} (${config.current})` })
  }

  return <div>
    <Select label={config.label} placeholder={loading ? 'Chargement…' : config.placeholder} options={options}
      disabled={loading || Boolean(loadError)} error={error || loadError}
      hint={!loading && !loadError && !options.length ? 'Aucun choix disponible. Contactez l’administration.' : undefined} {...props} />
    {loadError && <button type="button" className="btn btn--ghost btn--sm" onClick={() => refresh()}>Réessayer</button>}
  </div>
}
