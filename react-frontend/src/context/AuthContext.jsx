import { createContext, useContext, useEffect, useReducer, useCallback } from 'react'
import client, { readToken, storeToken, setUnauthorisedHandler } from '../api/client.js'

const AuthContext = createContext(null)

const initialState = {
  status: 'idle',
  token: null,
  user: null,
  error: null,
}

function reducer(state, action) {
  switch (action.type) {
    case 'loading':
      return { ...state, status: 'loading', error: null }
    case 'authed':
      return {
        status: 'authed',
        token: action.token,
        user: action.user,
        error: null,
      }
    case 'guest':
      return { ...initialState, status: 'guest' }
    case 'error':
      return { ...state, status: 'error', error: action.error }
    default:
      return state
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState)

  const bootstrap = useCallback(async () => {
    const token = readToken()
    if (!token) {
      dispatch({ type: 'guest' })
      return
    }
    dispatch({ type: 'loading' })
    try {
      const { data } = await client.get('/auth/me')
      dispatch({ type: 'authed', token, user: data.user })
    } catch {
      storeToken(null)
      dispatch({ type: 'guest' })
    }
  }, [])

  useEffect(() => {
    setUnauthorisedHandler(() => {
      storeToken(null)
      dispatch({ type: 'guest' })
    })
    bootstrap()
  }, [bootstrap])

  const login = useCallback(async (username, password) => {
    dispatch({ type: 'loading' })
    const { data } = await client.post('/auth/login', { username, password })
    storeToken(data.token)
    dispatch({ type: 'authed', token: data.token, user: data.user })
    return data.user
  }, [])

  const register = useCallback(async (payload) => {
    dispatch({ type: 'loading' })
    const { data } = await client.post('/auth/register', payload)
    storeToken(data.token)
    dispatch({ type: 'authed', token: data.token, user: data.user })
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await client.post('/auth/logout')
    } catch {
      // server-side logging is best-effort
    }
    storeToken(null)
    dispatch({ type: 'guest' })
  }, [])

  const value = {
    ...state,
    isAuthed: state.status === 'authed',
    isAdmin: state.user && state.user.role === 'admin',
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
