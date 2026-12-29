import { useEffect, useState } from 'react'
import { supabase, supabaseConfigured } from './supabaseClient.js'

function authErrorMessage(error) {
  const code = String(error?.code || '')
  const message = String(error?.message || '')
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) return 'That email and password did not match. Try again.'
  if (code === 'email_exists' || /already registered/i.test(message)) return 'That email may already have an account. Try signing in.'
  if (code === 'weak_password') return 'Choose a longer password and try again.'
  if (/fetch|network/i.test(message)) return 'Could not reach account services. Check your connection and try again.'
  return 'We could not complete that account request. Check your details and try again.'
}

export default function AuthPanel() {
  const [session, setSession] = useState(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [serverCheck, setServerCheck] = useState('')

  useEffect(() => {
    if (!supabase) {
      setSessionReady(true)
      return undefined
    }
    let active = true
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      setSession(data.session)
      if (sessionError) setError('Could not restore your sign-in. Please sign in again.')
      setSessionReady(true)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setMessage('')
      setServerCheck('')
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!session?.access_token) {
      setServerCheck('')
      return undefined
    }
    const controller = new AbortController()
    setServerCheck('Checking the app server…')
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${session.access_token}` },
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error(response.status === 401 ? 'rejected' : 'unavailable')
      const identity = await response.json()
      setServerCheck(`App server verified ${identity.email || 'your session'}.`)
    }).catch((requestError) => {
      if (requestError.name === 'AbortError') return
      setServerCheck(requestError.message === 'rejected'
        ? 'The app server rejected this session. Check its Supabase signing key setup.'
        : 'Could not reach the app server. Start Spring Boot, then try again.')
    })
    return () => controller.abort()
  }, [session?.access_token])

  async function submit(event) {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = mode === 'sign-up'
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) throw result.error
      setPassword('')
      if (mode === 'sign-up' && !result.data.session) {
        setMessage('Account created. Check the Supabase email confirmation setting if sign-in does not start.')
      } else if (mode === 'sign-up') {
        setMessage('Your account is ready. You are signed in.')
      } else {
        setMessage('You are signed in.')
      }
      if (result.data.session) setOpen(false)
    } catch (requestError) {
      setError(authErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function signOut() {
    if (!supabase || busy) return
    setBusy(true)
    setError('')
    setMessage('')
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) setError('Could not sign out right now. Please try again.')
    else setMessage('You are signed out. Your receipt calculator is still available.')
    setBusy(false)
  }

  return <div className="auth-account">
    {session ? <>
      <div className="auth-account-copy">
        <span className="auth-signed-in">Signed in</span>
        <span className="auth-email">{session.user.email}</span>
      </div>
      <button className="auth-trigger" type="button" onClick={signOut} disabled={busy}>Sign out</button>
      <span className="auth-server-check" role="status">{serverCheck}</span>
    </> : <>
      <button className="auth-trigger" type="button" aria-expanded={open} aria-controls="account-panel" onClick={() => { setOpen((value) => !value); setError(''); setMessage('') }}>
        {open ? 'Close' : 'Sign in'}
      </button>
      {open && <section className="auth-panel" id="account-panel" aria-label="Account sign in">
        {!supabaseConfigured ? <p className="auth-help" role="status">Add your Supabase URL and publishable or anon key to <code>frontend/.env.local</code>, then restart Vite.</p> : <>
          <div className="auth-mode-switch" aria-label="Account action">
            <button type="button" className={mode === 'sign-in' ? 'selected' : ''} aria-pressed={mode === 'sign-in'} onClick={() => { setMode('sign-in'); setError(''); setMessage('') }}>Sign in</button>
            <button type="button" className={mode === 'sign-up' ? 'selected' : ''} aria-pressed={mode === 'sign-up'} onClick={() => { setMode('sign-up'); setError(''); setMessage('') }}>Create account</button>
          </div>
          <form onSubmit={submit}>
            <label className="auth-field" htmlFor="account-email">Email
              <input id="account-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
            <label className="auth-field" htmlFor="account-password">Password
              <input id="account-password" type="password" autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>
            <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'sign-up' ? 'Create account' : 'Sign in'}</button>
          </form>
        </>}
        {message && <p className="auth-message" role="status">{message}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
      </section>}
      {sessionReady && message && !open && <span className="auth-feedback" role="status">{message}</span>}
    </>}
  </div>
}
