import { useEffect, useState } from 'react'

/**
 * Retourne une valeur différée : évite de déclencher une requête à chaque frappe.
 */
export default function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)

    return () => window.clearTimeout(timer)
  }, [value, delay])

  return debounced
}
