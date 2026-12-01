import { useContext } from 'react'
import NotificationContext from '../contexts/NotificationContextStore'

export default function useNotifications() {
  const context = useContext(NotificationContext)
  if (!context) throw new Error('Le centre de notifications nécessite NotificationProvider.')
  return context
}
