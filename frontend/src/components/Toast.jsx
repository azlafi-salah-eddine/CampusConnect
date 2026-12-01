import useToast from '../hooks/useToast'
import Icon from './Icons'

const ICONS = {
  success: 'checkCircle',
  error: 'xCircle',
  info: 'info',
}

export function ToastItem({ toast, onDismiss, announce = false }) {
  return (
    <div className={`toast toast--${toast.type}`} role={announce ? 'status' : undefined}>
      <span className="toast__icon" aria-hidden="true">
        <Icon name={ICONS[toast.type] || 'info'} size={18} />
      </span>
      <div className="toast__body">
        {toast.title ? <p className="toast__title">{toast.title}</p> : null}
        {toast.message ? <p className="toast__message">{toast.message}</p> : null}
      </div>
      <button
        type="button"
        className="toast__close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Fermer la notification"
      >
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}

export default function ToastContainer() {
  const { toasts, dismiss } = useToast()

  if (!toasts.length) return null

  return (
    <div className="toast-stack" role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} announce />
      ))}
    </div>
  )
}
