const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
export const TOKEN_KEY = 'stockmate.token';

/** An error from the API (or a network failure) with a readable message. */
export class ApiError extends Error {
  constructor(message, { status = 0, fields = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

function authToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Small fetch wrapper: adds the auth token and JSON headers, and turns every
 * failed response into an ApiError with the server's message and field errors.
 */
export async function apiRequest(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = authToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Check that the API is running and try again.');
  }

  let payload = null;
  if (res.status !== 204) {
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
  }

  if (!res.ok) {
    const serverError = payload?.error;
    throw new ApiError(serverError?.message || `Request failed with status ${res.status}.`, {
      status: res.status,
      fields: serverError?.fields || null,
    });
  }

  return payload;
}
