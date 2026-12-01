import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import useNotifications from '../hooks/useNotifications'
import useToast from '../hooks/useToast'
import EmptyState from './EmptyState'
import Icon from './Icons'
import LoadingSpinner from './LoadingSpinner'
import { formatDateTime } from '../utils/format'

export default function NotificationCenter() {
  const notifications = useNotifications()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const panelId = useId()
  const titleId = useId()
  useEffect(() => {
    if (!open) return undefined
    const pointer = (event) => { if (!containerRef.current?.contains(event.target)) setOpen(false) }
    const key = (event) => { if (event.key === 'Escape') { setOpen(false); buttonRef.current?.focus() } }
    document.addEventListener('pointerdown', pointer)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', pointer); document.removeEventListener('keydown', key) }
  }, [open])
  const markRead = async (id) => {
    try { await notifications.read(id) } catch (err) { toast.error('Action impossible', err.message) }
  }
  return <div className="notification-center" ref={containerRef}>
    <button ref={buttonRef} type="button" className={'navbar__icon-button notification-center__toggle ' + (open ? 'is-active' : '')}
      aria-label={'Notifications : ' + notifications.unread + ' non lues'} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((current) => !current)}>
      <Icon name="bell" size={19} />
      {notifications.unread > 0 ? <span className="notification-center__count">{notifications.unread > 99 ? '99+' : notifications.unread}</span> : null}
    </button>
    {open ? <section id={panelId} className="notification-panel" aria-labelledby={titleId}>
      <div className="notification-panel__header">
        <div><h2 id={titleId}>Notifications</h2><p>{notifications.unread} non lue(s)</p></div>
        <button type="button" className="navbar__icon-button" onClick={() => { setOpen(false); buttonRef.current?.focus() }} aria-label="Fermer le panneau des notifications"><Icon name="close" size={16} /></button>
      </div>
      {notifications.error ? <p className="notification-panel__error">{notifications.error}</p> : notifications.loading ? <LoadingSpinner /> :
        notifications.rows.length ? <div className="notification-panel__items">
          {notifications.rows.map((item) => <article key={item.id_notification} className={'notification-item ' + (!item.statut_lecture ? 'notification-item--unread' : '')}>
            <Icon name="bell" size={16} /><div><p className="notification-item__title">{item.titre}</p><p>{item.contenu}</p><p className="notification-item__date">{formatDateTime(item.date_creation)}</p>
              <div className="row">{item.url ? <Link to={item.url} onClick={() => { markRead(item.id_notification); setOpen(false) }}>Consulter</Link> : null}
                {!item.statut_lecture ? <button type="button" className="table-link" onClick={() => markRead(item.id_notification)}>Marquer comme lue</button> : null}
              </div>
            </div>
          </article>)}
        </div> : <EmptyState icon="bell" title="Aucune notification" description="Les confirmations et décisions apparaîtront ici." />}
      <Link className="notification-panel__footer" to="/notifications" onClick={() => setOpen(false)}>Voir toutes les notifications <Icon name="chevronRight" size={16} /></Link>
    </section> : null}
  </div>
}
