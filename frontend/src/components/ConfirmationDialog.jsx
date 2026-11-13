import Button from './Button'
import Icon from './Icons'
import Modal from './Modal'

export default function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirmer l’action',
  description,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  loading = false,
  tone = 'danger',
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger-solid' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <span className="confirm-icon" aria-hidden="true">
        <Icon name={tone === 'danger' ? 'alert' : 'info'} size={22} />
      </span>
      <p className="text-muted" style={{ fontSize: 13.5 }}>
        {description}
      </p>
    </Modal>
  )
}
