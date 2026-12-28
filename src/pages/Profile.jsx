import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';

export default function Profile() {
  const { user, status, updateProfile, setUser } = useAuth();
  const { resetAll } = useProgress();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.display_name ?? '');
  const [nameMsg, setNameMsg] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [delPw, setDelPw] = useState('');
  const [delMsg, setDelMsg] = useState('');
  const [leaving, setLeaving] = useState(false);

  // After deleting the account we are navigating home. React Router runs navigations as
  // transitions, so without this guard the "not logged in → /login" redirect below would win.
  if (leaving) return null;
  if (status === 'loading') return <div className="container page"><p className="muted">Loading…</p></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: '/profile' }} />;

  const saveName = async (e) => {
    e.preventDefault();
    try { await updateProfile({ display_name: name.trim() }); setNameMsg('Saved.'); } catch (err) { setNameMsg(err.message); }
  };
  const changePw = async (e) => {
    e.preventDefault();
    try {
      await api.changePassword({ current_password: pw.current, new_password: pw.next });
      setPw({ current: '', next: '' });
      setPwMsg('Password changed.');
    } catch (err) { setPwMsg(err.message); }
  };
  const reset = async () => {
    if (!window.confirm('Delete all your progress, bookmarks and practice history? This cannot be undone.')) return;
    await resetAll();
  };
  const deleteAccount = async (e) => {
    e.preventDefault();
    if (!window.confirm('Permanently delete your account and all of its data?')) return;
    try {
      await api.deleteAccount({ password: delPw });
      setLeaving(true);
      navigate('/', { replace: true });
      setUser(null);
    } catch (err) { setDelMsg(err.message); }
  };

  return (
    <div className="container page narrow">
      <h1>Profile</h1>
      <p className="muted">Signed in as <strong>{user.email}</strong> · member since {new Date(user.created_at).toLocaleDateString()}</p>

      <form className="card form-card" onSubmit={saveName}>
        <h2 className="h3">Display name</h2>
        <div className="field">
          <label htmlFor="pf-name" className="field-label">Name</label>
          <input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </div>
        <button type="submit" className="btn btn-primary btn-sm">Save</button>
        {nameMsg && <p className="small" role="status">{nameMsg}</p>}
      </form>

      <form className="card form-card" onSubmit={changePw}>
        <h2 className="h3">Change password</h2>
        <div className="field"><label htmlFor="pf-cur" className="field-label">Current password</label><input id="pf-cur" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
        <div className="field"><label htmlFor="pf-new" className="field-label">New password</label><input id="pf-new" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
        <button type="submit" className="btn btn-primary btn-sm">Change password</button>
        {pwMsg && <p className="small" role="status">{pwMsg}</p>}
      </form>

      <section className="card form-card danger-zone">
        <h2 className="h3">Danger zone</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>Reset all progress</button>
        <form onSubmit={deleteAccount} className="row-gap">
          <label htmlFor="pf-del" className="visually-hidden">Password to confirm account deletion</label>
          <input id="pf-del" type="password" placeholder="Password to confirm" value={delPw} onChange={(e) => setDelPw(e.target.value)} />
          <button type="submit" className="btn btn-danger btn-sm" disabled={!delPw}>Delete account</button>
        </form>
        {delMsg && <p className="form-error" role="alert">{delMsg}</p>}
      </section>
    </div>
  );
}
