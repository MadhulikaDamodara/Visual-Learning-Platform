import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, isOffline } from '../api/client';

const AuthContext = createContext(null);

/**
 * Holds the signed-in user (or null for guests).
 * status: 'loading' until the first /auth/me answer, then 'ready'.
 * backendAvailable: false when the API cannot be reached — the app then runs in guest mode.
 * sessionExpired: { userId, displayName } after the server answered 401 for a
 *   signed-in user (cookie expired, password changed elsewhere, server key rotated).
 *   The user is treated as logged out, but their unsent changes stay in the outbox
 *   (see ProgressContext) and are sent after they log in again.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const data = await api.me();
      setUser(data.user);
      setBackendAvailable(true);
    } catch (e) {
      setUser(null);
      if (isOffline(e)) setBackendAvailable(false);
    } finally {
      setStatus('ready');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.me()
      .then((data) => { if (!cancelled) { setUser(data.user); setBackendAvailable(true); } })
      .catch((e) => { if (!cancelled) { setUser(null); if (isOffline(e)) setBackendAvailable(false); } })
      .finally(() => { if (!cancelled) setStatus('ready'); });
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.login({ email, password });
    setUser(data.user);
    setBackendAvailable(true);
    setSessionExpired(null);
    return data.user;
  }, []);

  const register = useCallback(async (displayName, email, password) => {
    const data = await api.register({ display_name: displayName, email, password });
    setUser(data.user);
    setBackendAvailable(true);
    setSessionExpired(null);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } finally { setUser(null); setSessionExpired(null); }
  }, []);

  /** Called when the server rejects a signed-in request with 401. */
  const expireSession = useCallback((expiredUser) => {
    if (!expiredUser) return;
    setSessionExpired({ userId: expiredUser.id, displayName: expiredUser.display_name });
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (changes) => {
    const data = await api.updateProfile(changes);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(() => ({
    user, status, backendAvailable, sessionExpired, login, register, logout, updateProfile, refresh, setUser, expireSession,
  }), [user, status, backendAvailable, sessionExpired, login, register, logout, updateProfile, refresh, expireSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Like useAuth, but returns null outside <AuthProvider> (for components that also work standalone). */
export function useOptionalAuth() {
  return useContext(AuthContext);
}
