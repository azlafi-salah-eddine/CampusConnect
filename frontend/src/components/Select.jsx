import { useId } from 'react'
import Icon from './Icons'

export default function Select({
  label,
  error,
  hint,
  options = [],
  placeholder,
  id,
  required = false,
  className = '',
  containerClassName = '',
  children,
  ...props
}) {
  const generatedId = useId()
  const selectId = id || generatedId
  const describedBy = error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined

  return (
    <div className={`field ${containerClassName}`.trim()}>
      {label ? (
        <label className="field__label" htmlFor={selectId}>
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
      ) : null}

      <select
        id={selectId}
        required={required}
        className={['select', error ? 'select--error' : '', className].filter(Boolean).join(' ')}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        {...props}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {children}
      </select>

      {error ? (
        <p className="field__error" id={`${selectId}-error`}>
          <Icon name="alert" size={13} />
          {error}
        </p>
      ) : hint ? (
        <p className="field__hint" id={`${selectId}-hint`}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
