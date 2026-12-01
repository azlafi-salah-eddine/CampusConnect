import { useEffect, useRef } from 'react'

/**
 * Saisie OTP en six cases avec navigation automatique et collage du code complet.
 * La valeur reste contrôlée par le parent (chaîne de 0 à 6 chiffres).
 */
export default function OtpInput({
  value = '',
  onChange,
  length = 6,
  disabled = false,
  error = false,
  autoFocus = true,
  ariaLabel = 'Code de vérification à six chiffres',
}) {
  const refs = useRef([])
  const digits = Array.from({ length }, (_, index) => value[index] || '')

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus()
  }, [autoFocus])

  const commit = (next) => {
    onChange(next.join('').replace(/\D/g, '').slice(0, length))
  }

  const handleChange = (index, event) => {
    const raw = event.target.value.replace(/\D/g, '')

    if (!raw) {
      const next = digits.slice()
      next[index] = ''
      commit(next)
      return
    }

    const next = digits.slice()
    for (let offset = 0; offset < raw.length && index + offset < length; offset++) {
      next[index + offset] = raw[offset]
    }
    commit(next)
    refs.current[Math.min(index + raw.length, length - 1)]?.focus()
  }

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus()
    }
    if (event.key === 'ArrowLeft' && index > 0) refs.current[index - 1]?.focus()
    if (event.key === 'ArrowRight' && index < length - 1) refs.current[index + 1]?.focus()
  }

  const handlePaste = (event) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return

    event.preventDefault()
    onChange(pasted)
    refs.current[Math.min(pasted.length, length - 1)]?.focus()
  }

  return (
    <div
      className={`otp-input ${error ? 'otp-input--error' : ''}`.trim()}
      role="group"
      aria-label={ariaLabel}
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            refs.current[index] = element
          }}
          className="otp-input__box"
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={digit}
          disabled={disabled}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onPaste={handlePaste}
          onFocus={(event) => event.target.select()}
          aria-label={`Chiffre ${index + 1}`}
          aria-invalid={error ? 'true' : undefined}
        />
      ))}
    </div>
  )
}
