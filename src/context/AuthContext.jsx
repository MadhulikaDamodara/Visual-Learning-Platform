import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, isOffline } from '../api/client';

const AuthContext = createContext(null);

/**
 * Holds the signed-in user (or null for guests).
 * status: 'loading' until the first /auth/me answer, then 'ready'.
 * backendAvailable: false when the API cannot be reached — the app then runs in guest mode.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [backendAvailable, setBackendAvailable] = useState(true);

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
    return data.user;
  }, []);

  const register = useCallback(async (displayName, email, password) => {
    const data = await api.register({ display_name: displayName, email, password });
    setUser(data.user);
    setBackendAvailable(true);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } finally { setUser(null); }
  }, []);

  const updateProfile = useCallback(async (changes) => {
    const data = await api.updateProfile(changes);
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(() => ({
    user, status, backendAvailable, login, register, logout, updateProfile, refresh, setUser,
  }), [user, status, backendAvailable, login, register, logout, updateProfile, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
