import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const ToastContext = createContext(null)

let nextToastId = 1

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const push = useCallback(
    (toast) => {
      const id = nextToastId++
      const duration = toast.duration ?? 4200

      setToasts((current) => [...current, { id, type: 'info', ...toast }])

      if (duration > 0) {
        window.setTimeout(() => dismiss(id), duration)
      }

      return id
    },
    [dismiss]
  )

  const success = useCallback(
    (title, message) => push({ type: 'success', title, message }),
    [push]
  )

  const error = useCallback(
    (title, message) => push({ type: 'error', title, message }),
    [push]
  )

  const info = useCallback(
    (title, message) => push({ type: 'info', title, message }),
    [push]
  )

  const value = useMemo(
    () => ({ toasts, push, dismiss, success, error, info }),
    [toasts, push, dismiss, success, error, info]
  )

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>
}

export default ToastContext

export function useToastContext() {
  const context = useContext(ToastContext)

  if (!context) {
    throw new Error('useToastContext doit être utilisé dans un ToastProvider.')
  }

  return context
}
