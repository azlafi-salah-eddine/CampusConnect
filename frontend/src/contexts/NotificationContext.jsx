import { useCallback, useEffect, useMemo, useState } from 'react'
import useAuth from '../hooks/useAuth'
import api from '../services/api'
import NotificationContext from './NotificationContextStore'

export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id_utilisateur
  const role = user?.role
  const [state, setState] = useState({ rows: [], unread: 0, messagesUnread: 0, loading: true, error: '' })
  const refresh = useCallback(async (signal) => {
    if (!userId) return
    try {
      const [notifications, messages] = await Promise.all([
        api.get('/api/notifications', { params: { per_page: 10 }, signal }),
        role === 'administrateur' ? Promise.resolve(null) : api.get('/api/messages/unread-count', { signal }),
      ])
      if (!signal?.aborted) setState({ rows: notifications.data.data, unread: notifications.data.unread_count,
        messagesUnread: messages?.data.data.unread_count || 0, loading: false, error: '' })
    } catch (err) {
      if (!signal?.aborted) setState((current) => ({ ...current, loading: false, error: err.message }))
    }
  }, [role, userId])
  useEffect(() => {
    const controller = new AbortController()
    const reload = () => { if (!document.hidden) refresh(controller.signal) }
    Promise.resolve().then(reload)
    const timer = window.setInterval(reload, 30000)
    window.addEventListener('edulink:notifications', reload)
    document.addEventListener('visibilitychange', reload)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('edulink:notifications', reload)
      document.removeEventListener('visibilitychange', reload)
    }
  }, [refresh])
  const read = useCallback(async (id) => { await api.post('/api/notifications/' + id + '/read'); await refresh() }, [refresh])
  const readAll = useCallback(async () => { await api.post('/api/notifications/read-all'); await refresh() }, [refresh])
  const value = useMemo(() => ({ ...state, refresh, read, readAll }), [state, refresh, read, readAll])
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}
