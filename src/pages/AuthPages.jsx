import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Client-side validation mirrors the server's rules (server is the authority). */
export function validateRegistration({ displayName, email, password, confirm }) {
  const errors = {};
  const name = displayName.trim();
  if (name.length < 2 || name.length > 40) errors.displayName = 'Name must be 2–40 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.length > 254) errors.email = 'Enter a valid email address.';
  if (password.length < 8 || password.length > 128) errors.password = 'Password must be 8–128 characters.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Password needs at least one letter and one number.';
  if (confirm !== password) errors.confirm = 'Passwords do not match.';
  return errors;
}

function Field({ id, label, error, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">{label}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-err` : undefined} {...props} />
      {error && <span id={`${id}-err`} className="field-error">{error}</span>}
    </div>
  );
}

function OfflineNote() {
  return (
    <p className="notice" role="note">
      The account server is not reachable right now, so sign-in is unavailable. You can still use every lesson;
      progress is saved in this browser.
    </p>
  );
}

export function LoginPage() {
  const { login, user, backendAvailable, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const from = location.state?.from || '/dashboard';

  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setBusy(true);
    setError('');
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page auth-page">
      <form className="card auth-card" onSubmit={submit} noValidate>
        <h1>Log in</h1>
        {sessionExpired && (
          <p className="notice" role="note">
            Your session expired. Log in as {sessionExpired.displayName ?? 'the same user'} and any changes that were not saved yet will be sent to your account.
          </p>
        )}
        {!backendAvailable && <OfflineNote />}
        <Field id="login-email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field id="login-password" label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || !backendAvailable}>{busy ? 'Logging in…' : 'Log in'}</button>
        <p className="small center">No account? <Link to="/register">Create one</Link></p>
      </form>
    </div>
  );
}

export function RegisterPage() {
  const { register, user, backendAvailable } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const v = validateRegistration(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    setError('');
    try {
      await register(form.displayName.trim(), form.email.trim(), form.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
      if (err.fields) setErrors({ displayName: err.fields.display_name, email: err.fields.email, password: err.fields.password });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container page auth-page">
      <form className="card auth-card" onSubmit={submit} noValidate>
        <h1>Create your account</h1>
        <p className="muted small">Your progress, bookmarks and practice history will be saved to your account. Anything you did as a guest in this browser is merged in.</p>
        {!backendAvailable && <OfflineNote />}
        <Field id="reg-name" label="Display name" autoComplete="nickname" value={form.displayName} onChange={set('displayName')} error={errors.displayName} />
        <Field id="reg-email" label="Email" type="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
        <Field id="reg-password" label="Password (8+ characters, a letter and a number)" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} />
        <Field id="reg-confirm" label="Confirm password" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || !backendAvailable}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="small center">Already registered? <Link to="/login">Log in</Link></p>
      </form>
    </div>
  );
}
