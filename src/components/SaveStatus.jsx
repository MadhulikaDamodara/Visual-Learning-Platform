import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CloudOff, Loader2, LogIn, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useProgress } from '../context/ProgressContext';
import { readOutbox } from '../context/progressModel';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Why a guest's changes are not being saved (K-59 added the last two cases). */
const GUEST_NOT_SAVED = {
  storage: 'This browser is not allowing websites to store data, so your guest progress will be lost when you close this tab. Create an account to keep it.',
  'other-tab': 'Another VLP tab is saving your guest progress, and this browser cannot let two tabs save safely at the same time. Changes in this tab are kept until you close it and are saved as soon as the other tab is closed. Create an account to save from any tab.',
  unsupported: 'This browser has no safe way to save guest progress when several tabs are open, so changes are kept only until you close this tab. Create an account to keep them.',
};

/**
 * Site-wide banner for anything that puts a student's progress at risk (AU-01, AU-03):
 * expired session, a change the server rejected, the server being unreachable,
 * or a browser that refuses to store guest data. Renders nothing when all is well.
 */
export function SaveStatusBanner() {
  const { sessionExpired } = useAuth();
  const { saveStatus, storageReason, pendingCount, error, dismissError, retryNow } = useProgress();
  const { pathname, search } = useLocation();

  if (sessionExpired) {
    const pending = readOutbox(sessionExpired.userId).length;
    return (
      <div className="save-banner is-warning" role="alert">
        <LogIn size={18} aria-hidden="true" />
        <span>
          <strong>Your session has expired</strong>, so you have been logged out.{' '}
          {pending > 0
            ? `${plural(pending, 'unsaved change')} ${pending === 1 ? 'is' : 'are'} kept on this device and will be saved to your account when you log in again.`
            : 'Log in again to keep saving your progress to your account.'}
        </span>
        <Link to="/login" state={{ from: pathname + search }} className="btn btn-primary btn-sm">Log in again</Link>
      </div>
    );
  }
  if (error) {
    return (
      <div className="save-banner is-error" role="alert">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>
          {error.message}
          {saveStatus === 'retrying' && pendingCount > 0 && ` ${plural(pendingCount, 'change')} waiting to be saved.`}
        </span>
        {(error.kind === 'load' || saveStatus === 'retrying') && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={retryNow}>Retry now</button>
        )}
        <button type="button" className="icon-btn" onClick={dismissError} aria-label="Dismiss message"><X size={16} /></button>
      </div>
    );
  }
  if (saveStatus === 'retrying') {
    return (
      <div className="save-banner is-warning" role="status">
        <CloudOff size={18} aria-hidden="true" />
        <span>
          <strong>Not saved yet.</strong> The server can’t be reached right now. {plural(pendingCount, 'change')} {pendingCount === 1 ? 'is' : 'are'} kept
          on this device and will be sent automatically.
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={retryNow}>Retry now</button>
      </div>
    );
  }
  if (saveStatus === 'local-unavailable') {
    return (
      <div className="save-banner is-error" role="alert">
        <AlertTriangle size={18} aria-hidden="true" />
        <span>{GUEST_NOT_SAVED[storageReason] ?? GUEST_NOT_SAVED.storage}</span>
      </div>
    );
  }
  return null;
}

/** Small per-lesson indicator next to Bookmark / Mark complete: saved, saving or not saved yet. */
export function LessonSaveIndicator({ lessonKey }) {
  const { saveStatus, isPending, isGuest } = useProgress();
  let content;
  if (isGuest) {
    content = saveStatus === 'local-unavailable'
      ? <span className="save-ind is-error"><AlertTriangle size={14} aria-hidden="true" /> Not saved</span>
      : saveStatus === 'local-saving'
        ? <span className="save-ind"><Loader2 size={14} aria-hidden="true" className="spin" /> Saving…</span>
        : <span className="save-ind"><CheckCircle2 size={14} aria-hidden="true" /> Saved in this browser</span>;
  } else if (isPending(lessonKey)) {
    content = saveStatus === 'retrying'
      ? <span className="save-ind is-warning"><CloudOff size={14} aria-hidden="true" /> Not saved yet — will retry</span>
      : <span className="save-ind"><Loader2 size={14} aria-hidden="true" className="spin" /> Saving…</span>;
  } else {
    content = <span className="save-ind is-ok"><CheckCircle2 size={14} aria-hidden="true" /> Saved to your account</span>;
  }
  return <span className="save-ind-wrap" role="status" aria-live="polite">{content}</span>;
}
