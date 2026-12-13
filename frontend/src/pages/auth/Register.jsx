// Purpose: Registration page. Public signup always creates a Viewer (enforced by the backend).
// Connects to: AuthContext.register, backend POST /auth/register (no role field accepted).
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { apiErrorMessage } from '../../services/api.js';
import Button from '../../components/common/Button.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (fullName.trim().length < 2) return setError('Please enter your full name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return setError('Password must be at least 8 characters and contain letters and digits.');
    }
    if (password !== confirm) return setError('Passwords do not match.');
    setError(null);
    setSaving(true);
    try {
      await register({ fullName: fullName.trim(), email: email.trim(), password });
      navigate('/dashboard');
    } catch (err) {
      setError(apiErrorMessage(err, 'Registration failed. Please try again.'));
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
            <h1 className="h4 mt-2 mb-0">Create your account</h1>
            <p className="text-muted small mb-0">New accounts start with read-only Viewer access.</p>
          </div>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label className="form-label" htmlFor="register-name">Full name</label>
              <input id="register-name" className="form-control" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="register-email">Email</label>
              <input id="register-email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="register-password">Password</label>
              <input id="register-password" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
            </div>
            <div className="mb-3">
              <label className="form-label" htmlFor="register-confirm">Confirm password</label>
              <input id="register-confirm" type="password" className="form-control" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            </div>
            <Button type="submit" className="w-100" loading={saving}>Register</Button>
          </form>
          <p className="text-center small mt-3 mb-0">
            Already registered? <Link to="/login">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
