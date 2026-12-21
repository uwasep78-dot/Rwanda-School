import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SiteHeader from '../components/SiteHeader';

export default function LoginPage() {
  const { login, googleLogin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const googleButtonRef = useRef(null);
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!googleClientId || !googleButtonRef.current) return undefined;
    let cancelled = false;
    const renderGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential || cancelled) return;
          setError('');
          setBusy(true);
          try {
            const user = await googleLogin(response.credential);
            if (!cancelled) navigate(user.home || '/dashboard');
          } catch (err) {
            if (!cancelled) setError(err.response?.data?.message || 'Google sign-in failed. Please try again.');
          } finally {
            if (!cancelled) setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.min(340, googleButtonRef.current.clientWidth || 340),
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
  }, [googleClientId, googleLogin, navigate]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const user = await login(form.email.trim(), form.password);
      navigate(user.home || '/dashboard');
    } catch (err) {
      const serverMessage = err.response?.data?.message;
      const networkFailure = !err.response && err.request;
      setError(
        serverMessage ||
        (networkFailure
          ? 'The sign-in service did not respond. Please wait a moment and try again.'
          : 'We could not complete sign-in. Please try again.')
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SiteHeader />
      <main className="auth-wrap auth-wrap-enhanced">
        <section className="auth-intro" aria-label="Secure sign in">
          <span className="auth-eyebrow"><ShieldCheck size={15} /> YOUR NEXT OPPORTUNITY STARTS HERE</span>
          <h1>Welcome back to <span>InternConnect.</span></h1>
          <p>One secure sign-in for students, companies and administrators. We’ll take you straight to the workspace for your account.</p>
          <div className="auth-trust"><ShieldCheck size={18} /><span>Your account and sign-in are protected.</span></div>
        </section>
        <form className="auth-card auth-card-enhanced" onSubmit={submit} aria-busy={busy}>
          <div className="auth-card-heading">
            <span className="auth-card-kicker">ACCOUNT ACCESS</span>
            <h2>Sign in</h2>
            <p>Enter the email and password linked to your account.</p>
          </div>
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
            <div className="auth-field-label">
              <label htmlFor="login-password">Password</label>
              <Link to="/forgot-password" className="auth-forgot-link">Forgot password?</Link>
            </div>
            <div className="password-control">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                maxLength={72}
                placeholder="Enter your password"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(value => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <button className="btn btn-blue auth-submit" type="submit" disabled={busy}>
            {busy ? 'Signing you in…' : 'Sign in'}
            {!busy && <ArrowRight size={17} />}
          </button>
          <p className="auth-role-note">Students, company teams and administrators use this same sign-in. Access is assigned by your account role.</p>
          {googleClientId && (
            <>
              <div className="auth-divider" aria-hidden="true"><span>OR CONTINUE WITH</span></div>
              <div className="google-signin-wrap" aria-label="Continue with Google" aria-busy={busy}>
                <div ref={googleButtonRef} />
              </div>
            </>
          )}
          <p className="auth-note">New to InternConnect? <Link to="/choose-path">Create an account</Link></p>
        </form>
      </main>
    </>
  );
}
