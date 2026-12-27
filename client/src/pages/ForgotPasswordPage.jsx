import { useState } from 'react';
import { Link } from 'react-router';
import { MailCheck } from 'lucide-react';
import AuthPageShell from './AuthPageShell.jsx';
import { Button } from '../components/ui/Button.jsx';
import { FormAlert, TextField } from '../components/ui/TextField.jsx';
import { useForgotPassword } from '../hooks/useAuth.js';
import { getFieldErrors } from '../lib/api.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const forgot = useForgotPassword();
  const fieldErrors = getFieldErrors(forgot.error);

  const backToLogin = (
    <Link to="/login" className="font-semibold text-sign underline-offset-2 hover:underline">
      Back to log in
    </Link>
  );

  if (forgot.isSuccess) {
    return (
      <AuthPageShell title="Check your email" intro={forgot.data.message} footer={backToLogin}>
        <div className="flex items-start gap-3 rounded-xl bg-white p-5 ring-1 ring-ink/10">
          <MailCheck className="mt-0.5 size-5 shrink-0 text-sign" aria-hidden="true" />
          <p>
            Nothing there after a few minutes? Check your spam folder, or{' '}
            <button
              type="button"
              onClick={() => forgot.reset()}
              className="font-semibold text-sign underline-offset-2 hover:underline"
            >
              try another email
            </button>
            .
          </p>
        </div>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      title="Reset your password"
      intro="Enter the email you signed up with. We'll send you a link to choose a new password."
      footer={backToLogin}
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          forgot.mutate(email);
        }}
      >
        <FormAlert>{forgot.isError && !fieldErrors.email ? forgot.error.message : null}</FormAlert>
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
        />
        <Button type="submit" className="w-full" disabled={forgot.isPending}>
          {forgot.isPending ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
    </AuthPageShell>
  );
}
