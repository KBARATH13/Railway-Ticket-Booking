import { useState, type FormEvent } from 'react'
import { login, register } from '../api'
import type { AuthResponse } from '../types'
import { RailwayLink } from '../components/RailwayLayout'
import '../Styles/Auth.css'

const TOKEN_KEY = 'token'
const USER_KEY = 'user'

function saveSession(data: AuthResponse): void {
  window.localStorage.setItem(TOKEN_KEY, data.token)
  window.localStorage.setItem(
    USER_KEY,
    JSON.stringify({ name: data.name, email: data.email }),
  )
}

function navigate(to: string): void {
  window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

interface LoginPageProps {
  search: string
}

function getSafeRedirect(value: string | null): string {
  if (!value) return '/index.html'

  const target = new URL(value, window.location.origin)
  if (target.origin !== window.location.origin) return '/index.html'
  return `${target.pathname}${target.search}${target.hash}`
}

export function LoginPage({ search }: LoginPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const session = await login(email, password)
      saveSession(session)
      const params = new URLSearchParams(search)
      navigate(getSafeRedirect(params.get('redirect')))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Login failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="surface-card auth-card">
      <h1 className="page-heading">Login</h1>
      {error && <p className="feedback" role="alert">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="email">Email Address</label>
          <input
            className="form-control"
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="Enter your email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            className="form-control"
            id="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Enter password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : 'Sign In'}
        </button>
      </form>
      <p className="auth-switch">
        Don&apos;t have an account?{' '}
        <RailwayLink className="text-link" href="/register.html">
          Register here
        </RailwayLink>
      </p>
    </section>
  )
}

export function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (name.length <= 3) {
      setError('Username must be greater than 3 letters')
      return
    }
    if (!email.endsWith('@gmail.com')) {
      setError('Please enter a valid Gmail address (@gmail.com)')
      return
    }

    setSubmitting(true)
    try {
      const session = await register(name, email, password)
      saveSession(session)
      navigate('/login.html')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Registration failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="surface-card auth-card">
      <h1 className="page-heading">Create Account</h1>
      {error && <p className="feedback" role="alert">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="name">Full Name</label>
          <input
            className="form-control"
            id="name"
            type="text"
            autoComplete="name"
            required
            placeholder="Enter your full name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="email">Gmail Address</label>
          <input
            className="form-control"
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="Enter your Gmail address"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            className="form-control"
            id="password"
            type="password"
            autoComplete="new-password"
            required
            placeholder="Create a password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <button className="button" type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : 'Sign Up'}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account?{' '}
        <RailwayLink className="text-link" href="/login.html">
          Login here
        </RailwayLink>
      </p>
    </section>
  )
}
