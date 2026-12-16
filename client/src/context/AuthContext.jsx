import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, TOKEN_KEY } from '../api/client.js';

const USER_KEY = 'stockmate.user';
const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState(readStoredUser);
  const [ready, setReady] = useState(false);

  const saveSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // Check a saved token when the app loads. An expired or revoked token logs the user out.
  useEffect(() => {
    let cancelled = false;

    async function verifySession() {
      if (!token) {
        setReady(true);
        return;
      }
      try {
        const data = await apiRequest('/auth/me');
        if (!cancelled) {
          setUser(data.user);
          localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        }
      } catch (err) {
        if (!cancelled && (err.status === 401 || err.status === 403)) logout();
      } finally {
        if (!cancelled) setReady(true);
      }
    }

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  const login = useCallback(
    async (credentials) => {
      const data = await apiRequest('/auth/login', { method: 'POST', body: credentials, auth: false });
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession],
  );

  const register = useCallback(
    async (details) => {
      const data = await apiRequest('/auth/register', { method: 'POST', body: details, auth: false });
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession],
  );

  const value = useMemo(
    () => ({ user, token, ready, login, register, logout }),
    [user, token, ready, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
