// Purpose: Authentication state (React Context). Holds the current user, logs in/out, and
// safely restores a stored token by calling GET /users/me on load (clears the session on 401).
// Connects to: useAuth hook, ProtectedRoute/RoleRoute, api.js (401 handling), Login/Register pages.
import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import authService from '../services/authService';
import { TOKEN_STORAGE_KEY } from '../utils/constants';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await authService.me();
        if (!cancelled) setUser(me);
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    restore();
    const onUnauthorized = () => {
      setUser(null);
      setLoading(false);
    };
    window.addEventListener('vigilant-unauthorized', onUnauthorized);
    return () => {
      cancelled = true;
      window.removeEventListener('vigilant-unauthorized', onUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const data = await authService.login({ email, password });
    window.localStorage.setItem(TOKEN_STORAGE_KEY, data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authService.register(payload);
    window.localStorage.setItem(TOKEN_STORAGE_KEY, data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      hasRole: (...roles) => Boolean(user && roles.includes(user.role?.name)),
    }),
    [user, loading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
