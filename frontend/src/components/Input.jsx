import { useId, useState } from 'react'
import Icon from './Icons'

export default function Input({
  label,
  error,
  hint,
  icon,
  type = 'text',
  id,
  required = false,
  className = '',
  containerClassName = '',
  ...props
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'
  const inputType = isPassword && visible ? 'text' : type

  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  const inputClasses = [
    'input',
    icon ? 'input--with-icon' : '',
    isPassword ? 'input--with-action' : '',
    error ? 'input--error' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={`field ${containerClassName}`.trim()}>
      {label ? (
        <label className="field__label" htmlFor={inputId}>
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
      ) : null}

      <div className="input-wrap">
        {icon ? (
          <span className="input-wrap__icon" aria-hidden="true">
            <Icon name={icon} size={17} />
          </span>
        ) : null}

        <input
          id={inputId}
          type={inputType}
          required={required}
          className={inputClasses}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...props}
        />

        {isPassword ? (
          <button
            type="button"
            className="input-wrap__action"
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          >
            <Icon name={visible ? 'eyeOff' : 'eye'} size={17} />
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="field__error" id={`${inputId}-error`}>
          <Icon name="alert" size={13} />
          {error}
        </p>
      ) : hint ? (
        <p className="field__hint" id={`${inputId}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
