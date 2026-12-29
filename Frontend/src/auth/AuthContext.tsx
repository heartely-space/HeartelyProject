import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { ApiError, api, AuthUser } from '../api'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function restoreSession() {
      try {
        await api.csrf()
        const currentUser = await api.me()
        if (active) setUser(currentUser)
      } catch (cause) {
        if (
          active &&
          (!(cause instanceof ApiError) || cause.status !== 401)
        ) {
          setError('We could not check your session. Please try again.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    void restoreSession()
    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null)
    const signedInUser = await api.login({ email, password })
    setUser(signedInUser)
  }, [])

  const signOut = useCallback(async () => {
    setError(null)
    await api.logout()
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, error, signIn, signOut }),
    [user, loading, error, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
