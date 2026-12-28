import { useState } from 'react'
import { ArrowUpRight, LockKeyhole } from 'lucide-react'
import { api } from '../../services/api.js'
import BrandLogo from '../../components/BrandLogo.jsx'
import { getErrorMessage } from '../../utils/errorMessage.js'

export default function AuthScreen({ onLogin }) {
  const [register, setRegister] = useState(false)
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await api.post(`/auth/${register ? 'register' : 'login'}`, values)
      onLogin(data)
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to connect to the server.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-decoration decor-one" />
      <div className="auth-decoration decor-two" />
      <div className="auth-card">
        <BrandLogo className="auth-brand-logo" label="Mellow chat logo" />
        <p className="eyebrow">A little closer, every day</p>
        <h1>{register ? 'Make room for more.' : 'Good conversations\nstart here.'}</h1>
        <p className="auth-copy">{register ? 'Create an account and say hello to your people.' : 'Your people, your moments, all in one place.'}</p>
        <form onSubmit={submit}>
          {register && <label>Your name<input autoComplete="name" placeholder="Jamie Parker" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} required minLength={2} maxLength={60} /></label>}
          <label>Email address<input type="email" autoComplete="email" placeholder="you@example.com" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} required /></label>
          <label>Password<input type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder="At least 8 characters" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} required minLength={8} /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button auth-submit" disabled={loading}>{loading ? 'One moment…' : register ? 'Create account' : 'Sign in'}<ArrowUpRight size={17} /></button>
        </form>
        <p className="auth-switch">{register ? 'Already have an account?' : 'New around here?'} <button onClick={() => { setRegister(!register); setError('') }}>{register ? 'Sign in' : 'Create an account'}</button></p>
        <div className="auth-secure"><LockKeyhole size={13} /> Your conversations are private and secure</div>
      </div>
      <span className="auth-caption">MADE FOR THE MOMENTS IN BETWEEN</span>
    </main>
  )
}
