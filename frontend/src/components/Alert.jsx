import Icon from './Icons'

const VARIANTS = {
  info: { icon: 'info', title: 'Information' },
  success: { icon: 'checkCircle', title: 'Succès' },
  error: { icon: 'xCircle', title: 'Erreur' },
  warning: { icon: 'alert', title: 'Attention' },
}

export default function Alert({
  variant = 'info',
  title,
  children,
  onClose,
  className = '',
  action,
}) {
  const meta = VARIANTS[variant] || VARIANTS.info

  return (
    <div className={`alert alert--${variant} ${className}`.trim()} role="alert">
      <span className="alert__icon" aria-hidden="true">
        <Icon name={meta.icon} size={18} />
      </span>
      <div className="alert__content">
        <p className="alert__title">{title || meta.title}</p>
        {children ? <div>{children}</div> : null}
        {action ? <div style={{ marginTop: 10 }}>{action}</div> : null}
      </div>
      {onClose ? (
        <button type="button" className="alert__close" onClick={onClose} aria-label="Fermer l’alerte">
          <Icon name="close" size={15} />
        </button>
      ) : null}
    </div>
  )
}
