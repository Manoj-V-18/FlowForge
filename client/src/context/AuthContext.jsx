import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TOKEN_STORAGE_KEY } from '@/api/axiosClient';
import { fetchMeRequest, loginRequest, registerRequest } from '@/api/authApi';
import { useToast } from '@/components/common/ToastProvider';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { toast } = useToast();
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setSessionExpired(false);
    setUser(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setIsLoading(false);
      return;
    }

    fetchMeRequest()
      .then((me) => setUser(me))
      .catch(() => {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setSessionExpired(true);
      toast({
        title: 'Session expired',
        description: 'Your authentication token expired. Please sign in again.',
        variant: 'warning',
      });
    };

    window.addEventListener('flowforge:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('flowforge:unauthorized', handleUnauthorized);
  }, [toast]);

  const login = async (credentials) => {
    const result = await loginRequest(credentials);
    localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
    setSessionExpired(false);
    setUser(result.user);
    return result.user;
  };

  const register = async (payload) => {
    const result = await registerRequest(payload);
    localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
    setSessionExpired(false);
    setUser(result.user);
    return result.user;
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, sessionExpired, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
