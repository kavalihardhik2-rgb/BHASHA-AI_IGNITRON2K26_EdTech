import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'

// Logged-in teacher or student. Login is optional: every learning tool works without an account;
// an account adds classes and progress that a teacher can see.
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [checked, setChecked] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const r = await api.me()
      setUser(r.user)
    } catch {
      setUser(null)
    } finally {
      setChecked(true)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const value = useMemo(
    () => ({
      user,
      checked,
      refresh,
      login: async (body) => setUser((await api.login(body)).user),
      register: async (body) => setUser((await api.register(body)).user),
      logout: async () => {
        try {
          await api.logout()
        } finally {
          setUser(null)
        }
      },
      clear: () => setUser(null),
      // Records a score for a logged-in user so their teacher can see it. Silent if not logged in or offline.
      record: async (kind, topic, score, total) => {
        if (!user) return
        try {
          await api.addProgress({ kind, topic: String(topic).slice(0, 120), score, total })
        } catch {
          /* progress is optional */
        }
      },
    }),
    [user, checked, refresh],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
