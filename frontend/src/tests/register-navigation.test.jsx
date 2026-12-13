// Purpose: Frontend tests for registration validation, route protection and role-aware navigation.
// Connects to: pages/auth/Register.jsx, routes/ProtectedRoute.jsx, components/layout/Sidebar.jsx.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext.jsx';
import Register from '../pages/auth/Register.jsx';
import ProtectedRoute from '../routes/ProtectedRoute.jsx';
import Sidebar from '../components/layout/Sidebar.jsx';

function providerValue(overrides = {}) {
  return {
    user: null,
    loading: false,
    isAuthenticated: false,
    login: vi.fn(),
    logout: vi.fn(),
    register: vi.fn().mockResolvedValue({ id: '1' }),
    hasRole: () => false,
    ...overrides,
  };
}

describe('Register page validation', () => {
  it('rejects mismatched passwords and weak passwords', async () => {
    const user = userEvent.setup();
    const value = providerValue();
    render(
      <AuthContext.Provider value={value}>
        <MemoryRouter>
          <Register />
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await user.type(screen.getByLabelText(/full name/i), 'Test Learner');
    await user.type(screen.getByLabelText(/^email$/i), 'learner@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm password/i), 'short');
    await user.click(screen.getByRole('button', { name: /register/i }));
    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(value.register).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText(/^password$/i));
    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/^password$/i), 'StrongPass123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Different123');
    await user.click(screen.getByRole('button', { name: /register/i }));
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(value.register).not.toHaveBeenCalled();
  });
});

describe('ProtectedRoute', () => {
  it('redirects anonymous users to the login route', () => {
    render(
      <AuthContext.Provider value={providerValue()}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Login page</div>} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Secret dashboard</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Secret dashboard')).not.toBeInTheDocument();
  });

  it('renders children for authenticated users', () => {
    render(
      <AuthContext.Provider
        value={providerValue({
          user: { id: '1', fullName: 'V', email: 'v@test.local', role: { name: 'Viewer' } },
          isAuthenticated: true,
        })}
      >
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Login page</div>} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Secret dashboard</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Secret dashboard')).toBeInTheDocument();
  });
});

describe('Sidebar role-aware navigation', () => {
  it('hides administrator links from a Viewer', () => {
    render(
      <AuthContext.Provider
        value={providerValue({
          user: { id: '1', fullName: 'V', email: 'v@test.local', role: { name: 'Viewer' } },
          isAuthenticated: true,
        })}
      >
        <MemoryRouter>
          <Sidebar />
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    expect(screen.getByRole('link', { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /audit logs/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /user management/i })).not.toBeInTheDocument();
  });

  it('shows administrator links to an Administrator', () => {
    render(
      <AuthContext.Provider
        value={providerValue({
          user: { id: '1', fullName: 'A', email: 'a@test.local', role: { name: 'Administrator' } },
          isAuthenticated: true,
        })}
      >
        <MemoryRouter>
          <Sidebar />
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    expect(screen.getByRole('link', { name: /audit logs/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /user management/i })).toBeInTheDocument();
  });
});
