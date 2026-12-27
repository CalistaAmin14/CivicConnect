import { useEffect, useState } from 'react';
import { CircleCheck, Flag, ImagePlus, X } from 'lucide-react';
import { Button } from './ui/Button.jsx';
import AssignForm from './admin/AssignForm.jsx';
import { FormAlert, TextAreaField } from './ui/TextField.jsx';
import { useUpdateStatus } from '../hooks/useIssues.js';
import { getFieldErrors } from '../lib/api.js';
import { ACCEPTED_PHOTO_TYPES, shrinkPhoto } from '../lib/photo.js';

const isReopening = (from) => from === 'resolved' || from === 'rejected';

// What each change looks like on screen. The server decides which ones this person may use
// (issue.nextStatuses) and checks everything again when it's sent.
function actionFor(from, to) {
  if (isReopening(from)) {
    return {
      button: 'Reopen',
      variant: 'secondary',
      comment: {
        label: 'Why is it being reopened?',
        hint: 'The person who reported it sees this.',
        required: "Say why it's being reopened.",
      },
      confirm: 'Reopen report',
    };
  }
  return {
    in_progress: {
      button: 'Start work',
      variant: 'primary',
      comment: { label: 'Note for the reporter (optional)', hint: 'For example, when the crew will be there.' },
      confirm: 'Start work',
    },
    resolved: {
      button: 'Mark as fixed',
      variant: 'primary',
      comment: {
        label: 'What was done?',
        hint: 'The person who reported it sees this.',
        required: 'Say what was done to fix it.',
      },
      photo: true,
      confirm: 'Mark as fixed',
    },
    rejected: {
      button: 'Close without fixing',
      variant: 'secondary',
      comment: {
        label: 'Why is it being closed?',
        hint: "For example, it's another authority's road. The person who reported it sees this.",
        required: "Say why it's being closed without a fix.",
      },
      confirm: 'Close report',
    },
  }[to];
}

export default function StatusActions({ issue }) {
  const [chosen, setChosen] = useState(null); // the status being changed to, or 'department'
  const [done, setDone] = useState(''); // what was saved
  const update = useUpdateStatus(issue.id);

  if (issue.nextStatuses.length === 0 && !issue.canChangeDepartment) return null;

  const start = (to) => {
    update.reset();
    setDone('');
    setChosen(to);
  };

  return (
    <section className="mt-8 rounded-xl bg-white p-5 ring-2 ring-sign sm:p-6">
      <h2 className="text-lg font-bold">Update this report</h2>
      {issue.triage?.reason && issue.status === 'submitted' && (
        <p className="mt-2 flex w-fit items-start gap-2 rounded-md bg-marking/25 px-3 py-2 text-sm">
          <Flag className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {issue.triage.reason}
        </p>
      )}
      {done && !chosen && (
        <p role="status" className="mt-2 flex items-start gap-2 text-fixed">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {done}
        </p>
      )}

      {chosen === 'department' ? (
        <AssignForm
          issue={issue}
          onCancel={() => setChosen(null)}
          onDone={(message) => {
            setChosen(null);
            setDone(message);
          }}
        />
      ) : chosen ? (
        <ChangeForm
          key={chosen}
          from={issue.status}
          to={chosen}
          update={update}
          onCancel={() => setChosen(null)}
          onDone={() => {
            setChosen(null);
            setDone('Saved. The person who reported it has been notified.');
          }}
        />
      ) : (
        <div className="mt-4 flex flex-wrap gap-3">
          {/* Admins: a report waiting for review goes to a department first */}
          {issue.canChangeDepartment && !issue.department && (
            <Button onClick={() => start('department')}>Send to a department</Button>
          )}
          {issue.nextStatuses.map((to) => {
            const action = actionFor(issue.status, to);
            return (
              <Button key={to} variant={action.variant} onClick={() => start(to)}>
                {action.button}
              </Button>
            );
          })}
          {issue.canChangeDepartment && issue.department && (
            <Button variant="secondary" onClick={() => start('department')}>
              Move to another department
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function ChangeForm({ from, to, update, onCancel, onDone }) {
  const action = actionFor(from, to);
  const [comment, setComment] = useState('');
  const [photo, setPhoto] = useState(null); // { file, previewUrl }
  const [error, setError] = useState('');
  const fieldErrors = getFieldErrors(update.error);

  useEffect(() => () => photo && URL.revokeObjectURL(photo.previewUrl), [photo]);

  async function pickPhoto(file) {
    if (!file) return;
    if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) {
      setError('Use a JPG, PNG or WebP photo.');
      return;
    }
    setError('');
    const small = await shrinkPhoto(file);
    setPhoto({ file: small, previewUrl: URL.createObjectURL(small) });
  }

  function submit(e) {
    e.preventDefault();
    if (action.comment.required && comment.trim().length < 5) {
      setError(action.comment.required);
      return;
    }
    setError('');
    const form = new FormData();
    form.append('status', to);
    form.append('comment', comment);
    if (photo) form.append('photo', photo.file);
    update.mutate(form, { onSuccess: onDone });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-5">
      <FormAlert>{update.isError && !fieldErrors.comment && !fieldErrors.photo ? update.error.message : null}</FormAlert>
      <TextAreaField
        label={action.comment.label}
        hint={action.comment.hint}
        rows={3}
        maxLength={1000}
        value={comment}
        onChange={(e) => {
          setComment(e.target.value);
          setError('');
        }}
        error={error || fieldErrors.comment}
        autoFocus
      />

      {action.photo && (
        <div>
          <p className="font-semibold">Photo after the fix (optional)</p>
          {photo ? (
            <div className="mt-2 flex items-center gap-3">
              <img src={photo.previewUrl} alt="The photo after the fix" className="h-20 w-28 rounded-md object-cover" />
              <Button variant="ghost" size="sm" onClick={() => setPhoto(null)}>
                <X className="size-4" aria-hidden="true" />
                Remove
              </Button>
            </div>
          ) : (
            <label className="mt-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-white px-3.5 text-sm font-bold ring-1 ring-ink/20 hover:bg-concrete-deep has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-sign">
              <ImagePlus className="size-4" aria-hidden="true" />
              Add a photo
              <input
                type="file"
                accept={ACCEPTED_PHOTO_TYPES.join(',')}
                className="sr-only"
                onChange={(e) => {
                  pickPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {fieldErrors.photo && <p className="mt-1.5 text-sm font-medium text-alert">{fieldErrors.photo}</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={update.isPending}>
          {update.isPending ? 'Saving…' : action.confirm}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={update.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
