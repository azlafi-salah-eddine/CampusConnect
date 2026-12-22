import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icons'

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  closeOnOverlay = true,
  dismissible = true,
}) {
  const titleId = useId()
  const dialogRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && dismissible) onClose?.()
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)

    const timer = window.setTimeout(() => {
      const focusable = dialogRef.current?.querySelector(
        'input, select, textarea, button:not(.modal__close), a[href]'
      )
      focusable?.focus()
    }, 40)

    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
      window.clearTimeout(timer)
    }
  }, [open, onClose, dismissible])

  if (!open) return null

  return createPortal(
    (
      <div
        className="modal-overlay"
        onMouseDown={(event) => {
          if (dismissible && closeOnOverlay && event.target === event.currentTarget) onClose?.()
        }}
      >
        <div
          ref={dialogRef}
          className={`modal ${size === 'lg' ? 'modal--lg' : ''}`.trim()}
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? titleId : undefined}
        >
          <div className="modal__header">
            <div>
              {title ? (
                <h2 className="modal__title" id={titleId}>
                  {title}
                </h2>
              ) : null}
              {subtitle ? <p className="modal__subtitle">{subtitle}</p> : null}
            </div>
            {dismissible ? (
              <button type="button" className="modal__close" onClick={onClose} aria-label="Fermer">
                <Icon name="close" size={17} />
              </button>
            ) : null}
          </div>

          <div className="modal__body">{children}</div>

          {footer ? <div className="modal__footer">{footer}</div> : null}
        </div>
      </div>
    ),
    document.body,
  )
}
