import EmptyState from './EmptyState'
import LoadingSpinner from './LoadingSpinner'

export default function DataTable({
  columns,
  label,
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
  const alignEnd = (column) => column.key === 'actions' || column.align === 'end'

  return (
    <div className={`table-wrap ${columns.length > 5 ? 'table-wrap--wide' : ''} ${className}`.trim()}>
      <table className="data-table" role="table" aria-label={label}>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                role="columnheader"
                className={alignEnd(column) ? 'data-table__end' : undefined}
                style={column.width ? { width: column.width } : undefined}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row, index) => (
            <tr key={getKey(row, index)} role="row">
              {columns.map((column, columnIndex) => {
                const isAction = column.key === 'actions'
                const content = column.render ? column.render(row) : row[column.key]
                const cellClasses = [
                  column.className,
                  alignEnd(column) ? 'data-table__end' : '',
                  isAction ? 'data-table__action-cell' : '',
                ].filter(Boolean).join(' ')

                return (
                  <td key={column.key} role="cell" className={cellClasses || undefined}>
                    {columnIndex > 0 && !isAction ? (
                      <span className="data-table__label" aria-hidden="true">{column.label}</span>
                    ) : null}
                    {isAction ? content : <div className="data-table__value">{content}</div>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
