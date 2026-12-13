// Purpose: Login page (email + password). Validates locally, then calls AuthContext.login.
// Connects to: AuthContext, api.js error shape, ProtectedLayout (redirects back after login).
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { apiErrorMessage } from '../../services/api.js';
import Button from '../../components/common/Button.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await login(email.trim(), password);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Login failed. Check your email and password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <div className="card-body p-4">
          <div className="text-center mb-3">
            <img src="/images/logo.svg" alt="Vigilant AI" width="56" height="56" />
            <h1 className="h4 mt-2 mb-0">Vigilant AI</h1>
            <p className="text-muted small mb-0">Cybersecurity Monitoring &amp; Incident Management</p>
          </div>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label className="form-label" htmlFor="login-email">Email</label>
              <input id="login-email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input id="login-password" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            </div>
            <Button type="submit" className="w-100" loading={saving}>Log in</Button>
          </form>
          <p className="text-center small mt-3 mb-0">
            No account yet? <Link to="/register">Register</Link>
          </p>
          <p className="text-center text-muted small mt-2 mb-0">
            Development administrators sign in with the seed account configured in backend/.env.
          </p>
        </div>
      </div>
    </div>
  );
}
