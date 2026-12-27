import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import AuthPageShell from './AuthPageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { FormAlert, TextField } from '../components/ui/TextField.jsx';
import { useResetPassword } from '../hooks/useAuth.js';
import { getFieldErrors } from '../lib/api.js';

// Opened from the emailed link: /reset-password?token=...  (officer invites add &invite=1)
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const isInvite = params.get('invite') === '1';
  const [password, setPassword] = useState('');
  const reset = useResetPassword();
  const navigate = useNavigate();
  const fieldErrors = getFieldErrors(reset.error);

  const askAgain = (
    <Link to="/forgot-password" className="font-semibold text-sign underline-offset-2 hover:underline">
      Ask for a new link
    </Link>
  );

  if (!token) {
    return (
      <AuthPageShell
        title="This link is incomplete"
        intro="Open the link from the email again. If it still doesn't work, ask for a new one."
        footer={askAgain}
      />
    );
  }

  return (
    <AuthPageShell
      title={isInvite ? 'Choose your password' : 'Choose a new password'}
      intro={
        isInvite
          ? "You've been added to CivicConnect. Choose a password, and you'll go straight to your queue."
          : "Choose a new password. You'll be logged in, and logged out everywhere else."
      }
      footer={<>Link not working? {askAgain}</>}
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          reset.mutate({ token, password }, { onSuccess: () => navigate('/dashboard', { replace: true }) });
        }}
      >
        <FormAlert>
          {reset.isError && !fieldErrors.password ? (fieldErrors.token ?? reset.error.message) : null}
        </FormAlert>
        <TextField
          label={isInvite ? 'Password' : 'New password'}
          hint="At least 8 characters"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
        />
        <Button type="submit" className="w-full" disabled={reset.isPending}>
          {reset.isPending ? 'Saving…' : isInvite ? 'Save password' : 'Save new password'}
        </Button>
      </form>
    </AuthPageShell>
  );
}
