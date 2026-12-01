import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import useDebouncedValue from './useDebouncedValue'

export default function useApiList(path, initialFilters = {}) {
  const [filters, setFilters] = useState(() => ({ page: 1, per_page: 20, q: '', ...initialFilters }))
  const [result, setResult] = useState({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } })
  const [loading, setLoading] = useState(Boolean(path))
  const [error, setError] = useState('')
  const query = useDebouncedValue(filters.q, 300)
  const params = useMemo(() => ({ ...filters, q: query || undefined }), [filters, query])
  const refresh = useCallback(async (signal) => {
    if (!path) return
    setLoading(true)
    setError('')
    try {
      const { data } = await api.get(path, { params, signal })
      if (!signal?.aborted) setResult({ ...data, path, data: data.data || [], meta: data.meta || data })
    } catch (err) {
      if (!signal?.aborted) setError(err.message)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [path, params])
  useEffect(() => {
    const controller = new AbortController()
    Promise.resolve().then(() => refresh(controller.signal))
    return () => controller.abort()
  }, [refresh])
  const filter = (key, value) => setFilters((current) => ({ ...current, [key]: value, page: key === 'page' ? value : 1 }))
  const current = result.path === path
  return { rows: current ? result.data : [], meta: current ? result.meta : { current_page: 1, last_page: 1, total: 0 },
    extra: current ? result : {}, loading: Boolean(path) && (loading || (!current && !error)), error, filters, filter, refresh }
}
