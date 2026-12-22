/**
 * Thin JSON client for the Flask API (served under /api; proxied by Vite in development).
 *
 * - Sends cookies (Flask's signed, HttpOnly session cookie) with every request.
 * - Adds `X-Requested-With: VLP` to every request; the server rejects
 *   state-changing requests without it. Browsers do not let other sites add custom
 *   headers to cross-site requests without a CORS pre-flight (which the server never
 *   grants), so this blocks CSRF.
 * - Normalises errors into ApiError { status, message, fields }.
 */
export class ApiError extends Error {
  constructor(status, message, fields = {}, code = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.code = code;              // stable machine-readable reason, e.g. 'busy' (Phase 3)
  }
}

/** status 0 = the backend could not be reached at all. */
export const isOffline = (e) => e instanceof ApiError && (e.status === 0 || e.status === 502 || e.status === 503 || e.status === 504);

export async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'VLP',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server.');
  }
  let data = null;
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }
  if (!res.ok) {
    const err = data?.error ?? {};
    throw new ApiError(res.status, err.message || `Request failed (${res.status})`, err.fields || {}, err.code || '');
  }
  return data;
}

export const api = {
  health: () => request('GET', '/health'),
  me: () => request('GET', '/auth/me'),
  register: (payload) => request('POST', '/auth/register', payload),
  login: (payload) => request('POST', '/auth/login', payload),
  logout: () => request('POST', '/auth/logout', {}),
  updateProfile: (payload) => request('PATCH', '/auth/profile', payload),
  changePassword: (payload) => request('POST', '/auth/password', payload),
  deleteAccount: (payload) => request('DELETE', '/auth/account', payload),
  state: () => request('GET', '/me/state'),
  setProgress: (key, status) => request('PUT', `/me/progress/${key}`, { status }),
  clearProgress: (key) => request('DELETE', `/me/progress/${key}`),
  addBookmark: (key) => request('PUT', `/me/bookmarks/${key}`, {}),
  removeBookmark: (key) => request('DELETE', `/me/bookmarks/${key}`),
  addAttempt: (payload) => request('POST', '/me/attempts', payload),
  addActivity: (payload) => request('POST', '/me/activity', payload),
  sync: (payload) => request('POST', '/me/sync', payload),
  resetProgress: () => request('POST', '/me/reset', {}),
};
