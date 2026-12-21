import { useState } from 'react';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';
import { authAPI } from '../api';

export default function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  async function submitRequest(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await authAPI.requestPasswordReset(email.trim());
      setMessage(response.data.message || 'If an account matches that email, a reset link will be sent shortly.');
    } catch (err) {
      setError(err.response?.data?.message || 'We could not process your request. Please try again later.');
    } finally { setBusy(false); }
  }

  async function submitReset(event) {
    event.preventDefault();
    if (busy) return;
    setError(''); setMessage('');
    if (password !== confirmPassword) { setError('The passwords do not match.'); return; }
    if (password.length < 12) { setError('Choose a password with at least 12 characters.'); return; }
    setBusy(true);
    try {
      const response = await authAPI.resetPassword(token, password);
      setMessage(response.data.message || 'Your password has been updated.');
      setComplete(true);
    } catch (err) {
      setError(err.response?.data?.message || 'This reset link is invalid or has expired. Request a new one.');
    } finally { setBusy(false); }
  }

  return (
    <>
      <SiteHeader />
      <main className="auth-wrap auth-wrap-enhanced">
        <section className="auth-intro" aria-label="Account recovery">
          <span className="auth-eyebrow"><ShieldCheck size={15} /> SECURE ACCOUNT RECOVERY</span>
          <h1>Get back to <span>your account.</span></h1>
          <p>Use a secure, one-time email link to choose a new password for your InternConnect Rwanda account.</p>
          <div className="auth-trust"><ShieldCheck size={18} /><span>Reset links expire after 30 minutes.</span></div>
        </section>
        <section className="reset-card">
          <span className="auth-card-kicker">{token ? 'CHOOSE A NEW PASSWORD' : 'ACCOUNT ACCESS'}</span>
          <h1>{token ? 'Reset password' : 'Forgot password?'}</h1>
          <p>{token ? 'Create a new password to secure your account.' : 'Enter the email address linked to your student or company account. If it matches an account, we’ll email a reset link.'}</p>
          {message && <div className="reset-feedback success" role="status">{message}</div>}
          {error && <div className="reset-feedback error" role="alert">{error}</div>}

          {!token ? (
            <form onSubmit={submitRequest}>
              <div className="field">
                <label htmlFor="reset-email">Email address</label>
                <input id="reset-email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck="false" maxLength={254} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <button className="btn btn-blue" type="submit" disabled={busy}><Mail size={16} />{busy ? 'Sending request…' : 'Send reset link'}</button>
            </form>
          ) : !complete ? (
            <form onSubmit={submitReset}>
              <div className="field">
                <label htmlFor="new-password">New password</label>
                <input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 12 characters" />
              </div>
              <div className="field">
                <label htmlFor="confirm-password">Confirm new password</label>
                <input id="confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Enter the new password again" />
              </div>
              <button className="btn btn-blue" type="submit" disabled={busy}><KeyRound size={16} />{busy ? 'Updating password…' : 'Update password'}</button>
            </form>
          ) : null}
          <Link className="reset-back" to="/login"><ArrowLeft size={15} /> Back to sign in</Link>
        </section>
      </main>
    </>
  );
}
