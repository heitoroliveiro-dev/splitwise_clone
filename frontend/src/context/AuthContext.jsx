import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [user, setUser] = useState(null)
  const [bootstrapping, setBootstrapping] = useState(true)

  useEffect(() => {
    const bootstrap = async () => {
      if (!token) {
        setBootstrapping(false)
        return
      }

      try {
        const currentUser = await api.getCurrentUser()
        setUser(currentUser)
      } catch (error) {
        localStorage.removeItem('token')
        localStorage.removeItem('authId')
        setToken(null)
        setUser(null)
      } finally {
        setBootstrapping(false)
      }
    }

    bootstrap()
  }, [token])

  const login = async ({ email, password }) => {
    const authData = await api.login({ email, password })
    const authId = authData.authId || authData.userId // Handle both field names
    localStorage.setItem('token', authData.token)
    localStorage.setItem('authId', authId)
    setToken(authData.token)

    const currentUser = await api.getCurrentUser()
    setUser(currentUser)
    return currentUser
  }

  const register = async ({ name, email, password }) => {
    const registered = await api.register({ name, email, password })
    return registered
  }

  const logout = async () => {
    try {
      await api.logout()
    } catch (error) {
      // Keep client logout flow even if server request fails.
    } finally {
      localStorage.removeItem('token')
      localStorage.removeItem('authId')
      setToken(null)
      setUser(null)
    }
  }

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      bootstrapping,
      login,
      register,
      logout,
    }),
    [token, user, bootstrapping],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
