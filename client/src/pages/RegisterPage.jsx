import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Workflow } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { FormField, Input } from '@/components/ui/input';
import { useToast } from '@/components/common/ToastProvider';

export function RegisterPage() {
  const { user, register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password });
      toast({
        title: 'Account created',
        description: 'Your FlowForge workspace is ready.',
        variant: 'success',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to create account');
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
            <h1 className="text-[15px] font-semibold text-ink">Create your account</h1>
            <p className="text-xs text-ink-secondary">Start automating workflows in FlowForge</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-status-errorBorder bg-status-errorBg px-3 py-2 text-xs text-status-errorText">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Full name" htmlFor="register-name">
            <Input
              id="register-name"
              required
              minLength={2}
              placeholder="Alex Rivera"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>

          <FormField label="Email address" htmlFor="register-email">
            <Input
              id="register-email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>

          <FormField label="Password" htmlFor="register-password" hint="Minimum 6 characters">
            <Input
              id="register-password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="mt-5 border-t border-border pt-4 text-center text-xs text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
