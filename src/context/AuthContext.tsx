import { useState, useEffect, useCallback, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AuthContext } from './auth-context'
import { endServerSession, refreshSession, setSessionAccessToken } from '../api/client'
import type { AuthUser } from '../types'
import { clearStoredSession, isTokenValid, readAccessToken, restoreStoredSession, saveAccessToken, saveUserProfile } from '../utils/authSessionStorage'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthUser | null>(restoreStoredSession)

  const login = (u: AuthUser) => {
    queryClient.clear()
    clearStoredSession()
    try {
      saveUserProfile(u)
      saveAccessToken(u.accessToken)
      setSessionAccessToken(u.accessToken)
      setUser(u)
    } catch (error) {
      clearStoredSession()
      setSessionAccessToken(null)
      setUser(null)
      throw error
    }
  }

  const logout = useCallback(() => {
    endServerSession()
    queryClient.clear()
    clearStoredSession()
    setSessionAccessToken(null)
    setUser(null)
  }, [queryClient])

  const updateUser = (partial: Partial<AuthUser>) => {
    setUser((prev) => {
      if (!prev) return prev
      const updated = { ...prev, ...partial }
      saveUserProfile(updated)
      return updated
    })
  }

  // verifica expiração a cada minuto e ao focar a janela
  useEffect(() => {
    const check = () => {
      try {
        const token = readAccessToken()
        if (user && (!token || !isTokenValid(token))) {
          void refreshSession().then((refreshedUser) => {
            if (!refreshedUser) logout()
          })
        }
      } catch {
        logout()
      }
    }
    check()
    const interval = setInterval(check, 60_000)
    window.addEventListener('focus', check)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', check)
    }
  }, [logout, user])

  useEffect(() => {
    const restoreRefreshedUser = (event: Event) => {
      const refreshedUser = (event as CustomEvent<{ user?: AuthUser }>).detail?.user
      if (!refreshedUser?.accessToken) return
      saveUserProfile(refreshedUser)
      setUser(refreshedUser)
    }
    window.addEventListener('kea:session-refreshed', restoreRefreshedUser)
    return () => window.removeEventListener('kea:session-refreshed', restoreRefreshedUser)
  }, [])

  useEffect(() => {
    const synchronizeSession = (event: StorageEvent) => {
      if (event.key !== null && event.key !== 'kealex_token' && event.key !== 'kealex_user') return
      const restored = restoreStoredSession()
      queryClient.clear()
      setSessionAccessToken(restored?.accessToken ?? null)
      setUser(restored)
    }
    window.addEventListener('storage', synchronizeSession)
    return () => window.removeEventListener('storage', synchronizeSession)
  }, [queryClient])

  return (
    <AuthContext.Provider value={{ user, role: user?.role ?? null, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  )
}
