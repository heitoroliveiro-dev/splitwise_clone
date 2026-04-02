import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const initialLogin = {
  email: '',
  password: '',
}

const initialRegister = {
  name: '',
  email: '',
  password: '',
}

const AuthPage = () => {
  const navigate = useNavigate()
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [loginForm, setLoginForm] = useState(initialLogin)
  const [registerForm, setRegisterForm] = useState(initialRegister)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const onLoginChange = (event) => {
    const { name, value } = event.target
    setLoginForm((current) => ({ ...current, [name]: value }))
  }

  const onRegisterChange = (event) => {
    const { name, value } = event.target
    setRegisterForm((current) => ({ ...current, [name]: value }))
  }

  const submitLogin = async (event) => {
    event.preventDefault()
    setLoading(true)
    setFeedback('')
    setError('')

    try {
      await login(loginForm)
      setFeedback('Login successful. Redirecting to dashboard...')
      setLoginForm(initialLogin)
      navigate('/app')
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setLoading(false)
    }
  }

  const submitRegister = async (event) => {
    event.preventDefault()
    setLoading(true)
    setFeedback('')
    setError('')

    try {
      await register(registerForm)

      setFeedback('Account created. You can log in now.')
      setRegisterForm(initialRegister)
      setMode('login')
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page auth-page">
      <div className="auth-layout content-wrap">
        <aside className="auth-panel reveal reveal-1">
          <p className="kicker">Access your expense workspace</p>
          <h1>Choose your next move</h1>
          <p>
            New here? Create your account and launch your first group. Already a member? Log in and keep your
            balances up to date.
          </p>
          <ul>
            <li>Fast onboarding with clear forms</li>
            <li>Protected routes with JWT security</li>
            <li>Shared group visibility and payment history</li>
          </ul>
          <Link to="/" className="btn btn-ghost">Back to landing</Link>
        </aside>

        <section className="auth-card reveal reveal-2">
          <div className="auth-switch" role="tablist" aria-label="Choose authentication mode">
            <button
              className={mode === 'login' ? 'switch active' : 'switch'}
              onClick={() => {
                setMode('login')
                setFeedback('')
                setError('')
              }}
              type="button"
            >
              I have an account
            </button>
            <button
              className={mode === 'register' ? 'switch active' : 'switch'}
              onClick={() => {
                setMode('register')
                setFeedback('')
                setError('')
              }}
              type="button"
            >
              Create account
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={submitLogin} className="auth-form" noValidate>
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                value={loginForm.email}
                onChange={onLoginChange}
              />

              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                name="password"
                type="password"
                required
                placeholder="••••••••"
                value={loginForm.password}
                onChange={onLoginChange}
              />

              <button disabled={loading} className="btn btn-primary" type="submit">
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>
          ) : (
            <form onSubmit={submitRegister} className="auth-form" noValidate>
              <label htmlFor="register-name">Name</label>
              <input
                id="register-name"
                name="name"
                type="text"
                required
                placeholder="Your name"
                value={registerForm.name}
                onChange={onRegisterChange}
              />

              <label htmlFor="register-email">Email</label>
              <input
                id="register-email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                value={registerForm.email}
                onChange={onRegisterChange}
              />

              <label htmlFor="register-password">Password</label>
              <input
                id="register-password"
                name="password"
                type="password"
                required
                minLength={6}
                placeholder="At least 6 characters"
                value={registerForm.password}
                onChange={onRegisterChange}
              />

              <button disabled={loading} className="btn btn-primary" type="submit">
                {loading ? 'Creating...' : 'Create account'}
              </button>
            </form>
          )}

          {feedback ? <p className="feedback success">{feedback}</p> : null}
          {error ? <p className="feedback error">{error}</p> : null}
        </section>
      </div>
    </div>
  )
}

export default AuthPage
