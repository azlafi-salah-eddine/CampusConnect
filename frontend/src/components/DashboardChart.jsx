import { useId } from 'react'
import Card from './Card'

const countFormatter = new Intl.NumberFormat('fr-FR')
const compactFormatter = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

export default function DashboardChart({
  title,
  subtitle,
  items = [],
  variant = 'donut',
  totalLabel = 'au total',
  children,
}) {
  const titleId = useId()
  const chartId = useId()
  const series = items.map((item) => ({
    ...item,
    value: Number.isFinite(Number(item.value)) ? Math.max(0, Number(item.value)) : 0,
  }))
  const total = series.reduce((sum, item) => sum + item.value, 0)
  const largest = Math.max(1, ...series.map((item) => item.value))
  const magnitude = 10 ** Math.floor(Math.log10(largest))
  const maximum = Math.max(3, Math.ceil(largest / magnitude) * magnitude)

  return (
    <Card className="dashboard-section metric-card tone-blue">
      <div className="card__header">
        <div>
          <h2 id={titleId} className="card__title">{title}</h2>
          {subtitle ? <p className="card__subtitle">{subtitle}</p> : null}
        </div>
      </div>
      <div className="card__body">
        {variant === 'bars' ? (
          <figure className="metric-bars" aria-labelledby={titleId}>
            {series.map((item) => (
              <div className={`metric-bars__row tone-${item.tone || 'blue'}`} key={item.label}>
                <div className="metric-bars__label">
                  <span>{item.label}</span>
                  <strong className="mono">{countFormatter.format(item.value)}</strong>
                </div>
                <svg viewBox="0 0 300 12" preserveAspectRatio="none" aria-hidden="true">
                  <rect width="300" height="12" rx="6" className="metric-bars__track" />
                  {[0, 1, 2, 3].map((tick) => (
                    <line key={tick} x1={tick * 100} x2={tick * 100} y1="0" y2="12" className="metric-bars__grid" />
                  ))}
                  <rect width={(item.value / maximum) * 300} height="12" rx="6" className="metric-bars__fill" />
                </svg>
              </div>
            ))}
            <div className="metric-bars__scale" aria-hidden="true">
              {[0, 1, 2, 3].map((tick) => <span key={tick}>{countFormatter.format(Math.round(maximum * tick / 3))}</span>)}
            </div>
          </figure>
        ) : (
          <figure className="metric-chart" aria-labelledby={titleId}>
            <svg viewBox="0 0 180 180" role="img" aria-labelledby={chartId}>
              <title id={chartId}>
                {title} : {series.map((item) => `${item.label}, ${countFormatter.format(item.value)}`).join(' ; ')}.
              </title>
              <circle cx="90" cy="90" r="68" className="metric-chart__track" />
              {series.filter((item) => item.value > 0).map((item) => {
                const index = series.indexOf(item)
                const start = series.slice(0, index).reduce((sum, entry) => sum + entry.value, 0)
                return (
                  <circle
                    key={item.label}
                    cx="90"
                    cy="90"
                    r="68"
                    pathLength="100"
                    strokeDasharray={`${item.value / total * 100} ${100 - item.value / total * 100}`}
                    strokeDashoffset={-start / total * 100}
                    className={`metric-chart__segment tone-${item.tone || 'blue'}`}
                  />
                )
              })}
              <text x="90" y="88" className="metric-chart__total">
                {total >= 1000000 ? compactFormatter.format(total) : countFormatter.format(total)}
              </text>
              <text x="90" y="108" className="metric-chart__total-label">{totalLabel}</text>
            </svg>
            <ul className="metric-chart__legend">
              {series.map((item) => (
                <li key={item.label} className={`tone-${item.tone || 'blue'}`}>
                  <span className="metric-chart__swatch" aria-hidden="true" />
                  <span>{item.label}</span>
                  <strong className="mono">{countFormatter.format(item.value)}</strong>
                </li>
              ))}
            </ul>
          </figure>
        )}
        {total === 0 ? <p className="metric-chart__empty">Aucune donnée à représenter pour le moment.</p> : null}
        {children}
      </div>
    </Card>
  )
}
