import { useCallback, useState } from 'react'
import AuthScreen from './features/auth/AuthScreen.jsx'
import ChatWorkspace from './features/chat/ChatWorkspace.jsx'

export default function App() {
  const [session, setSession] = useState(() => {
    const token = localStorage.getItem('chatterbox-token')
    return token ? { token, user: null } : null
  })

  const login = useCallback((data) => {
    localStorage.setItem('chatterbox-token', data.token)
    setSession(data)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('chatterbox-token')
    setSession(null)
  }, [])

  return session
    ? <ChatWorkspace session={session} setSession={setSession} onLogout={logout} />
    : <AuthScreen onLogin={login} />
}
