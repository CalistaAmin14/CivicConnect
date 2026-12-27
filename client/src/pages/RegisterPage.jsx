import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import AuthPageShell from './AuthPageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { TextField, FormAlert } from '../components/ui/TextField.jsx';
import { useRegister } from '../hooks/useAuth.js';
import { getFieldErrors } from '../lib/api.js';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const register = useRegister();
  const navigate = useNavigate();

  const fieldErrors = getFieldErrors(register.error);
  const hasFieldErrors = Object.keys(fieldErrors).length > 0;

  const update = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    register.mutate(form, {
      onSuccess: () => navigate('/dashboard', { replace: true }),
    });
  };

  return (
    <AuthPageShell
      title="Create your account"
      intro="You'll use it to report problems and follow them until they're fixed."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-sign underline-offset-2 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormAlert>
          {register.isError && !hasFieldErrors ? register.error.message : null}
        </FormAlert>
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={update}
          error={fieldErrors.name}
        />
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
          autoComplete="new-password"
          hint="At least 8 characters."
          value={form.password}
          onChange={update}
          error={fieldErrors.password}
        />
        <Button type="submit" className="w-full" disabled={register.isPending}>
          {register.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthPageShell>
  );
}
