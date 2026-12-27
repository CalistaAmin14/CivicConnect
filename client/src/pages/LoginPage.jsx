import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import AuthPageShell from './AuthPageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { TextField, FormAlert } from '../components/ui/TextField.jsx';
import { useLogin } from '../hooks/useAuth.js';
import { getFieldErrors } from '../lib/api.js';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();

  const fieldErrors = getFieldErrors(login.error);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    login.mutate(form, {
      // Send the user back to the page they were trying to open, if any.
      onSuccess: () => navigate(location.state?.from?.pathname ?? '/dashboard', { replace: true }),
    });
  };

  return (
    <AuthPageShell
      title="Log in"
      intro="Follow your reports and see what's changed."
      footer={
        <>
          New to CivicConnect?{' '}
          <Link to="/register" className="font-semibold text-sign underline-offset-2 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormAlert>{login.isError && !hasFieldErrors ? login.error.message : null}</FormAlert>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={update}
          error={fieldErrors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={update}
          error={fieldErrors.password}
        />
        <p className="-mt-2 text-right text-sm">
          <Link to="/forgot-password" className="font-semibold text-sign underline-offset-2 hover:underline">
            Forgot your password?
          </Link>
        </p>
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </AuthPageShell>
  );
}
