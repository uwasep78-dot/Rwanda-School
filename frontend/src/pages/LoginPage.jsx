import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SiteHeader from '../components/SiteHeader';

export default function LoginPage() {
  const { login, googleLogin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);\n  const googleButtonRef = useRef(null);\n  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return undefined;
    let cancelled = false;
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential || busy) return;
          setError('');
          setBusy(true);
          try {
            const user = await googleLogin(response.credential);
            navigate(user.home || '/dashboard');
          } catch (err) {
            setError(err.response?.data?.message || 'Google sign-in failed. Please try again.');
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: 320,
      });
    };

    let script = document.querySelector('script[data-google-identity]');
    if (window.google?.accounts?.id) {
      renderGoogleButton();
    } else {
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.dataset.googleIdentity = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderGoogleButton);
    }
    return () => {
      cancelled = true;
      if (script) script.removeEventListener('load', renderGoogleButton);
    };
  }, [googleClientId, googleLogin, navigate, busy]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const user = await login(form.email.trim(), form.password);
      navigate(user.home || '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'We could not sign you in. Check your email and password, then try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="auth-wrap">
        <form className="auth-card" onSubmit={submit} aria-busy={busy}>
          <h1>Welcome back</h1>
          <p>Log in to your InternConnect Rwanda account.</p>
          {error && <div className="form-error" role="alert" aria-live="polite">{error}</div>}
          <div className="field">
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              autoCapitalize="none"
              spellCheck="false"
              required
              maxLength={254}
              placeholder="you@example.com"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={72}
              placeholder="Enter your password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <button className="btn btn-blue" style={{ width: '100%', marginTop: 6 }} disabled={busy}>
            {busy ? 'Signing in…' : 'Login'}
          </button>
          <div className="auth-divider" aria-hidden="true"><span>OR</span></div>
          {googleClientId ? (
            <div className="google-signin-wrap" aria-label="Continue with Google" aria-busy={busy}>
              <div ref={googleButtonRef} />
            </div>
          ) : (
            <button type="button" className="btn btn-outline-dark" style={{ width: '100%' }} disabled>
              Continue with Google
            </button>
          )}
          {!googleClientId && <p className="field-hint">Google sign-in will appear after the Google client ID is configured in the frontend hosting settings.</p>}
          <p className="auth-note">Don't have an account? <Link to="/choose-path">Get started</Link></p>
        </form>
      </main>
    </>
  );
}
