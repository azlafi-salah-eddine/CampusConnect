export default function Badge({ children, tone = 'muted', dot = false, className = '' }) {
  return (
    <span className={`badge tone-${tone} ${className}`.trim()}>
      {dot ? <span className="badge__dot" aria-hidden="true" /> : null}
      {children}
    </span>
  )
}
