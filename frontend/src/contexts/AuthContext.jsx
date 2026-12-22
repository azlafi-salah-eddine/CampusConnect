import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import * as authService from '../services/authService'
import { getProfile } from '../services/profileService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const currentUser = await authService.me()
      setUser(currentUser)

      return currentUser
    } catch {
      setUser(null)

      return null
    }
  }, [])

  useEffect(() => {
    let mounted = true

    const bootstrap = async () => {
      try {
        const currentUser = await authService.me()
        if (mounted) setUser(currentUser)
      } catch {
        if (mounted) setUser(null)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    const handleUnauthorized = () => setUser(null)

    bootstrap()
    window.addEventListener('auth:unauthorized', handleUnauthorized)

    return () => {
      mounted = false
      window.removeEventListener('auth:unauthorized', handleUnauthorized)
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const currentUser = await authService.login(credentials)
    setUser(currentUser)

    return currentUser
  }, [])

  const register = useCallback(async (payload) => {
    return authService.register(payload)
  }, [])

  const registerOrganizer = useCallback(async (payload) => {
    return authService.registerOrganizer(payload)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      setUser(null)
    }
  }, [])

  const reloadProfile = useCallback(async () => {
    const profile = await getProfile()
    setUser(profile)

    return profile
  }, [])

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    registerOrganizer,
    logout,
    refresh,
    reloadProfile,
    updateUser: setUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthContext

export function useAuthContext() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuthContext doit être utilisé dans un AuthProvider.')
  }

  return context
}
