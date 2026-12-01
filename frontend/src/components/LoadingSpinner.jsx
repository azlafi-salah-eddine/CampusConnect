export default function LoadingSpinner({ label = 'Chargement…', size = 'md', className = '' }) {
  return (
    <div className={`spinner-wrap ${className}`.trim()} role="status" aria-live="polite">
      <span className={`spinner ${size === 'sm' ? 'spinner--sm' : ''}`.trim()} aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </div>
  )
}

export function FullPageLoader({ label = 'Chargement de votre espace…' }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <div className="page-loader__inner">
        <img src="/images/edulink-log02.png" alt="EduLink" />
        <span className="page-loader__bar" aria-hidden="true" />
        <span className="sr-only">{label}</span>
      </div>
    </div>
  )
}
