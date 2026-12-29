import { FormEvent, ReactNode, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError, api } from '../api'
import { useAuth } from './AuthContext'
import './AuthPages.css'

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'Something went wrong. Please try again.'
}

function useOneTimeToken(): string {
  const location = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => {
    const fragmentToken = new URLSearchParams(
      window.location.hash.slice(1),
    ).get('token')
    const legacyQueryToken = new URLSearchParams(window.location.search).get(
      'token',
    )
    return fragmentToken || legacyQueryToken || ''
  })

  useEffect(() => {
    if (token) {
      navigate(location.pathname, { replace: true })
    }
  }, [location.pathname, navigate, token])

  return token
}

function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: ReactNode
}) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="auth-brand" to="/">
          heartely
        </Link>
        <p className="auth-eyebrow">Understand. Connect. Grow.</p>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
      </section>
    </main>
  )
}

export function SignInPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(email, password)
      navigate('/')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your Heartely account."
    >
      <form className="auth-form" onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            maxLength={320}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            required
            maxLength={128}
          />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <div className="auth-links">
        <Link to="/forgot-password">Forgot password?</Link>
        <Link to="/verification/resend">Resend verification email</Link>
      </div>
      <p className="auth-switch">
        New to Heartely? <Link to="/register">Create an account</Link>
      </p>
    </AuthLayout>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await api.register({ name, email, password })
      setMessage(result.message)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Your personal space is yours. Sharing is always your choice."
    >
      {message ? (
        <div className="auth-success" role="status">
          <p>{message}</p>
          <p>Check your email for a verification link before signing in.</p>
          <button className="auth-submit" onClick={() => navigate('/sign-in')}>
            Go to sign in
          </button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label>
            Name
            <input
              type="text"
              autoComplete="name"
              value={name}
              onChange={event => setName(event.target.value)}
              required
              minLength={1}
              maxLength={160}
            />
          </label>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
              maxLength={320}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
              minLength={12}
              maxLength={128}
              aria-describedby="password-requirement"
            />
            <small id="password-requirement">Use at least 12 characters.</small>
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      )}
      <p className="auth-switch">
        Already have an account? <Link to="/sign-in">Sign in</Link>
      </p>
    </AuthLayout>
  )
}

export function VerifyEmailPage() {
  const token = useOneTimeToken()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function verify() {
    setError('')
    setBusy(true)
    try {
      await api.verifyEmail(token)
      setMessage('Your email is verified. You can now sign in.')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="Confirm that you own this email address to activate your account."
    >
      {message ? (
        <div className="auth-success" role="status">{message}</div>
      ) : token ? (
        <div className="auth-form">
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" onClick={verify} disabled={busy}>
            {busy ? 'Verifying…' : 'Verify email'}
          </button>
        </div>
      ) : (
        <p className="auth-error" role="alert">
          This verification link is missing its token. Request another email below.
        </p>
      )}
      <p className="auth-switch">
        <Link to="/verification/resend">Request another verification email</Link>
        {' · '}
        <Link to="/sign-in">Sign in</Link>
      </p>
    </AuthLayout>
  )
}

export function ResendVerificationPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await api.resendVerification(email)
      setMessage(result.message)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Resend verification"
      subtitle="If the account needs verification, we’ll send a fresh link."
    >
      <form className="auth-form" onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            maxLength={320}
          />
        </label>
        {message && <p className="auth-success" role="status">{message}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send verification email'}
        </button>
      </form>
      <p className="auth-switch"><Link to="/sign-in">Back to sign in</Link></p>
    </AuthLayout>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await api.requestPasswordReset(email)
      setMessage(result.message)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email and we’ll send reset instructions if an eligible account exists."
    >
      <form className="auth-form" onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            maxLength={320}
          />
        </label>
        {message && <p className="auth-success" role="status">{message}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="auth-switch"><Link to="/sign-in">Back to sign in</Link></p>
    </AuthLayout>
  )
}

export function ResetPasswordPage() {
  const token = useOneTimeToken()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await api.resetPassword(token, password)
      setMessage('Your password has been reset. You can now sign in.')
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Your reset link is single-use and expires after a short time."
    >
      {message ? (
        <div className="auth-success" role="status">
          <p>{message}</p>
          <button className="auth-submit" onClick={() => navigate('/sign-in')}>
            Go to sign in
          </button>
        </div>
      ) : !token ? (
        <p className="auth-error" role="alert">
          This reset link is missing its token. Request a new one.
        </p>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
              minLength={12}
              maxLength={128}
            />
          </label>
          <label>
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              required
              minLength={12}
              maxLength={128}
            />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'Resetting…' : 'Reset password'}
          </button>
        </form>
      )}
      <p className="auth-switch"><Link to="/sign-in">Back to sign in</Link></p>
    </AuthLayout>
  )
}
