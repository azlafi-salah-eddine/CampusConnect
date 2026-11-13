import Icon from './Icons'

export default function Button({
  children,
  variant = 'primary',
  size,
  icon,
  iconRight,
  loading = false,
  block = false,
  className = '',
  type = 'button',
  disabled,
  ...props
}) {
  const classes = [
    'btn',
    `btn--${variant}`,
    size ? `btn--${size}` : '',
    block ? 'btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} disabled={disabled || loading} {...props}>
      {loading ? <span className="btn__spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={16} /> : null}
      {children}
      {!loading && iconRight ? <Icon name={iconRight} size={16} /> : null}
    </button>
  )
}
