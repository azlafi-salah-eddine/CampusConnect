import Icon from './Icons'

export default function StatCard({ icon, label, value, hint, tone = 'blue' }) {
  return (
    <article className="stat-card">
      <span className={`stat-card__icon stat-card__icon--${tone}`} aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <div className="stat-card__body">
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value mono">{value}</p>
        {hint ? <p className="stat-card__hint">{hint}</p> : null}
      </div>
    </article>
  )
}
