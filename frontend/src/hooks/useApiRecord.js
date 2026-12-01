import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'

export default function useApiRecord(path) {
  const [record, setRecord] = useState({ path: null, data: null })
  const [loading, setLoading] = useState(Boolean(path))
  const [error, setError] = useState('')
  const refresh = useCallback(async (signal) => {
    if (!path) return
    setLoading(true)
    setError('')
    try {
      const response = await api.get(path, { signal })
      if (!signal?.aborted) setRecord({ path, data: response.data.data })
    } catch (err) {
      if (!signal?.aborted) setError(err)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [path])
  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(() => refresh(controller.signal))
    return () => controller.abort()
  }, [refresh])
  return { data: record.path === path ? record.data : null, loading: Boolean(path) && (loading || (record.path !== path && !error)), error: error?.message || '', status: error?.status, refresh }
}
