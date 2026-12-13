// Purpose: Frontend tests for the login form (validation + successful submit calls login).
// Connects to: pages/auth/Login.jsx, AuthContext (mocked value), Vitest + React Testing Library.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext.jsx';
import Login from '../pages/auth/Login.jsx';

function renderLogin(login) {
  return render(
    <AuthContext.Provider
      value={{
        user: null,
        loading: false,
        isAuthenticated: false,
        login,
        logout: vi.fn(),
        register: vi.fn(),
        hasRole: () => false,
      }}
    >
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('Login page', () => {
  it('shows validation errors for empty and malformed input', async () => {
    const user = userEvent.setup();
    const login = vi.fn();
    renderLogin(login);

    await user.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText(/please enter your email and password/i)).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email/i), 'not-an-email');
    await user.type(screen.getByLabelText(/password/i), 'whatever123');
    await user.click(screen.getByRole('button', { name: /log in/i }));
    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('calls login with trimmed credentials on valid submit', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue({ id: '1' });
    renderLogin(login);

    await user.type(screen.getByLabelText(/email/i), ' analyst@vigilant.local ');
    await user.type(screen.getByLabelText(/password/i), 'AnalystPass123');
    await user.click(screen.getByRole('button', { name: /log in/i }));

    expect(login).toHaveBeenCalledWith('analyst@vigilant.local', 'AnalystPass123');
  });
});
