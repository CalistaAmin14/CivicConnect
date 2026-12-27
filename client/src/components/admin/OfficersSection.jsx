import { useState } from 'react';
import { CircleCheck, Plus } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { FormAlert, TextField } from '../ui/TextField.jsx';
import { useCreateOfficer, useDepartments, useOfficers, useResendInvite, useUpdateOfficer } from '../../hooks/useAdmin.js';
import { useHealth } from '../../hooks/useIssues.js';
import { getFieldErrors } from '../../lib/api.js';
import { timeAgo } from '../../lib/format.js';

const selectClasses =
  'block h-11 w-full rounded-md border border-ink/25 bg-white px-3 outline-none focus:border-sign focus:ring-2 focus:ring-sign/30';

// What to tell the admin after an invite link was made
function useInviteNote() {
  const { data: health } = useHealth();
  return (emailSent, email) => {
    if (!emailSent) return { tone: 'error', text: "The email couldn't be sent. Check the server's email settings, then use Send new link." };
    if (health?.email === 'terminal') {
      return { tone: 'ok', text: `Email isn't set up on this server, so the link for ${email} was printed in the API terminal.` };
    }
    return { tone: 'ok', text: `We've emailed ${email} a link to choose a password.` };
  };
}

function Message({ message }) {
  if (!message) return null;
  return message.tone === 'error' ? (
    <p role="alert" className="mt-3 text-sm font-medium text-alert">{message.text}</p>
  ) : (
    <p role="status" className="mt-3 flex items-start gap-2 text-sm font-medium text-fixed">
      <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {message.text}
    </p>
  );
}

export default function OfficersSection() {
  const { data: officers, isPending, isError, error } = useOfficers();
  const { data: departments } = useDepartments();
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState(null);

  return (
    <section aria-labelledby="officers-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="officers-heading" className="text-2xl font-bold">
            Officers
          </h2>
          <p className="mt-1 text-ink-muted">Officers see and update the reports of their own department.</p>
        </div>
        {!adding && departments && (
          <Button
            size="sm"
            onClick={() => {
              setAdding(true);
              setMessage(null);
            }}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add officer
          </Button>
        )}
      </div>

      <Message message={message} />

      {adding && (
        <div className="mt-6 rounded-xl bg-white p-5 ring-2 ring-sign sm:p-6">
          <h3 className="text-lg font-bold">New officer</h3>
          <p className="mt-0.5 text-sm text-ink-muted">They get an email with a link to choose their password.</p>
          <OfficerForm
            departments={departments}
            onCancel={() => setAdding(false)}
            onAdded={(result) => {
              setAdding(false);
              setMessage(result);
            }}
          />
        </div>
      )}

      {isPending && <p className="mt-6 text-ink-muted" role="status">Loading officers…</p>}
      {isError && <p className="mt-6 font-medium text-alert" role="alert">{error.message}</p>}
      {officers?.length === 0 && !adding && (
        <p className="mt-6 rounded-xl border-2 border-dashed border-ink/20 px-6 py-8 text-ink-muted">
          No officers yet. Add one and they&apos;ll get an email to choose their password.
        </p>
      )}
      {officers?.length > 0 && (
        <ul className="mt-4 divide-y divide-ink/10 rounded-xl bg-white ring-1 ring-ink/10">
          {officers.map((officer) => (
            <OfficerRow key={officer.id} officer={officer} departments={departments} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OfficerForm({ departments, onCancel, onAdded }) {
  const create = useCreateOfficer();
  const inviteNote = useInviteNote();
  const errors = getFieldErrors(create.error);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const active = departments.filter((d) => d.isActive);

  function submit(e) {
    e.preventDefault();
    create.mutate(
      { name, email, departmentId },
      {
        onSuccess: ({ officer, emailSent }) => {
          const note = inviteNote(emailSent, officer.email);
          onAdded({ tone: note.tone, text: `${officer.name} added to ${officer.department.name}. ${note.text}` });
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-5">
      <FormAlert>{create.isError && Object.keys(errors).length === 0 ? create.error.message : null}</FormAlert>
      <div className="grid gap-5 sm:grid-cols-3">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" />
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          autoComplete="off"
        />
        <div>
          <label htmlFor="new-officer-dept" className="block font-semibold">
            Department
          </label>
          <select
            id="new-officer-dept"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            aria-invalid={errors.departmentId ? true : undefined}
            className={`mt-1.5 ${selectClasses}`}
          >
            <option value="" disabled>
              Choose a department
            </option>
            {active.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          {errors.departmentId && <p className="mt-1.5 text-sm font-medium text-alert">{errors.departmentId}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Adding…' : 'Add officer and send link'}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={create.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function OfficerRow({ officer, departments }) {
  const [mode, setMode] = useState(null); // 'move' | 'remove' | null
  const [message, setMessage] = useState(null);
  const [departmentId, setDepartmentId] = useState(officer.department?.id ?? '');
  const update = useUpdateOfficer();
  const resend = useResendInvite();
  const inviteNote = useInviteNote();
  const firstName = officer.name.split(' ')[0];
  const busy = update.isPending || resend.isPending;

  const change = (changes, text) => {
    setMessage(null);
    update.mutate(
      { id: officer.id, ...changes },
      {
        onSuccess: () => {
          setMode(null);
          setMessage({ tone: 'ok', text });
        },
        onError: (err) => setMessage({ tone: 'error', text: err.message }),
      },
    );
  };

  const sendLink = () => {
    setMessage(null);
    resend.mutate(officer.id, {
      onSuccess: ({ emailSent }) => setMessage(inviteNote(emailSent, officer.email)),
      onError: (err) => setMessage({ tone: 'error', text: err.message }),
    });
  };

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-bold">{officer.name}</span>
            {!officer.active && (
              <span className="rounded bg-alert/10 px-1.5 py-0.5 text-xs font-semibold text-alert">No access</span>
            )}
          </p>
          <p className="break-all text-sm text-ink-muted">{officer.email}</p>
          <p className="mt-1 text-sm">{officer.department?.name ?? 'No department'}</p>
          <p className="text-sm text-ink-muted">
            {officer.lastLoginAt ? `Last logged in ${timeAgo(officer.lastLoginAt)}` : "Hasn't logged in yet"}
          </p>
        </div>
        {mode === null && (
          <div className="flex flex-wrap gap-2">
            {officer.active ? (
              <>
                <Button variant="secondary" size="sm" onClick={sendLink} disabled={busy}>
                  {resend.isPending ? 'Sending…' : 'Send new link'}
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setMode('move')} disabled={busy}>
                  Change department
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setMode('remove')} disabled={busy}>
                  Remove access
                </Button>
              </>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => change({ active: true }, `${firstName} can log in again.`)} disabled={busy}>
                {update.isPending ? 'Restoring…' : 'Restore access'}
              </Button>
            )}
          </div>
        )}
      </div>

      {mode === 'move' && (
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const to = departments.find((d) => d.id === departmentId);
            change({ departmentId }, `${firstName} is now in ${to?.name}.`);
          }}
        >
          <div className="min-w-56 flex-1 sm:flex-none">
            <label htmlFor={`move-${officer.id}`} className="block text-sm font-semibold">
              Move {firstName} to
            </label>
            <select
              id={`move-${officer.id}`}
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className={`mt-1 ${selectClasses}`}
            >
              {departments
                ?.filter((d) => d.isActive || d.id === officer.department?.id)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </div>
          <Button type="submit" size="sm" className="h-11" disabled={busy || departmentId === officer.department?.id}>
            {update.isPending ? 'Saving…' : 'Save'}
          </Button>
          <Button variant="ghost" size="sm" className="h-11" onClick={() => setMode(null)} disabled={busy}>
            Cancel
          </Button>
        </form>
      )}

      {mode === 'remove' && (
        <div role="group" aria-label={`Remove ${officer.name}'s access`} className="mt-3 rounded-lg bg-alert/5 p-4 ring-1 ring-alert/20">
          <p>
            Remove {firstName}&apos;s access? They&apos;ll be logged out and can&apos;t log in until you restore it. Their
            reports stay with the department.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button variant="danger" size="sm" onClick={() => change({ active: false }, `${firstName} can no longer log in.`)} disabled={busy}>
              {update.isPending ? 'Removing…' : 'Remove access'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setMode(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <Message message={message} />
    </li>
  );
}
