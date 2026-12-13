import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { renderWithProviders } from './testUtils';

const mockLogin = vi.fn();
const mockRegister = vi.fn();
let mockAuthState = {
  user: null,
  sessionExpired: false,
  login: mockLogin,
  register: mockRegister,
};

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

describe('Frontend Authentication Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = {
      user: null,
      sessionExpired: false,
      login: mockLogin,
      register: mockRegister,
    };
  });

  test('LoginPage submits credentials and displays API errors', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValueOnce(new Error('Invalid email or password'));

    render(renderWithProviders(<LoginPage />, { initialEntries: ['/login'] }));

    await user.type(screen.getByLabelText(/email address/i), 'ada@flowforge.dev');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'ada@flowforge.dev',
        password: 'wrongpass',
      });
    });
    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
  });

  test('LoginPage displays session expired banner when sessionExpired is true', () => {
    mockAuthState.sessionExpired = true;

    render(renderWithProviders(<LoginPage />, { initialEntries: ['/login'] }));

    expect(screen.getByText(/your session expired/i)).toBeInTheDocument();
  });

  test('RegisterPage enforces minimum password length and submits valid registration', async () => {
    const user = userEvent.setup();
    mockRegister.mockResolvedValueOnce({ id: 'u1', name: 'Grace', email: 'grace@flowforge.dev' });

    render(renderWithProviders(<RegisterPage />, { initialEntries: ['/register'] }));

    await user.type(screen.getByLabelText(/full name/i), 'Grace Hopper');
    await user.type(screen.getByLabelText(/email address/i), 'grace@flowforge.dev');
    await user.type(screen.getByLabelText(/password/i), '123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(mockRegister).not.toHaveBeenCalled();
    expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/password/i));
    await user.type(screen.getByLabelText(/password/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        name: 'Grace Hopper',
        email: 'grace@flowforge.dev',
        password: 'secret123',
      });
    });
  });
});
