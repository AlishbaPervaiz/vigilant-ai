// Purpose: useAuth() hook - typed access to AuthContext with a guard if used outside the provider.
// Connects to: AuthContext.jsx, pages/components that need the current user or hasRole().
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext.jsx';

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>.');
  return ctx;
}

export default useAuth;
