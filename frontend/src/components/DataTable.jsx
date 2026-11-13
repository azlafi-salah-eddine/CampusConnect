import EmptyState from './EmptyState'
import LoadingSpinner from './LoadingSpinner'

export default function DataTable({
  columns,
  rows = [],
  loading = false,
  loadingLabel = 'Chargement des données…',
  empty,
  rowKey = 'id',
  className = '',
}) {
  if (loading) {
    return <LoadingSpinner label={loadingLabel} />
  }

  if (!rows.length) {
    return <EmptyState {...(empty || {})} />
  }

  const getKey = (row, index) => (typeof rowKey === 'function' ? rowKey(row, index) : row[rowKey] ?? index)

  return (
    <div className={`table-wrap ${className}`.trim()}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} style={column.width ? { width: column.width } : undefined}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={getKey(row, index)}>
              {columns.map((column) => (
                <td key={column.key} className={column.className || ''}>
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
