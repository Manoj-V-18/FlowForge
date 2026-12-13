import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Workflow } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { useToast } from '@/components/common/ToastProvider';

export function LoginPage() {
  const { user, sessionExpired, login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      toast({ title: 'Signed in', description: 'Welcome back to FlowForge.', variant: 'success' });
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-[380px] rounded-lg border border-border bg-surface p-6 shadow-subtle">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-accent text-white">
            <Workflow className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold text-ink">Sign in to FlowForge</h1>
            <p className="text-xs text-ink-secondary">Workflow Automation Platform</p>
          </div>
        </div>

        {sessionExpired && !error && (
          <div className="mb-4 rounded-md border border-status-warningBorder bg-status-warningBg px-3 py-2 text-xs text-status-warningText">
            Your session expired. Please sign in again to continue.
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-md border border-status-errorBorder bg-status-errorBg px-3 py-2 text-xs text-status-errorText">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Email address" htmlFor="login-email">
            <Input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField label="Password" htmlFor="login-password">
            <Input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-secondary">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-medium text-accent hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
