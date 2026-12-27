import { useState } from 'react';
import { Button } from '../ui/Button.jsx';
import { FormAlert, TextAreaField } from '../ui/TextField.jsx';
import { departmentFor, useAssignDepartment, useDepartments } from '../../hooks/useAdmin.js';
import { getFieldErrors } from '../../lib/api.js';
import { CATEGORIES, categoryOf } from '../../lib/issues.js';

const selectClasses =
  'mt-1.5 block h-11 w-full rounded-md border border-ink/25 bg-white px-3 outline-none focus:border-sign focus:ring-2 focus:ring-sign/30';

// Admins: send a report to a department, or move it to another one. The type can be
// corrected at the same time, and the department follows the type until it's picked by hand.
// Used in the review queue and on the report's own page.
export default function AssignForm({ issue, onDone, onCancel }) {
  const { data: departments, isPending, isError } = useDepartments();
  const assign = useAssignDepartment(issue.id);
  const currentId = issue.department?.id ?? null;

  const [category, setCategory] = useState(issue.category);
  const [pickedId, setPickedId] = useState(null); // chosen by hand; null = follow the type
  const [comment, setComment] = useState('');

  if (isPending) return <p className="mt-4 text-ink-muted" role="status">Loading departments…</p>;
  if (isError) return <p className="mt-4 font-medium text-alert" role="alert">Couldn&apos;t load the departments.</p>;

  const choices = departments.filter((d) => d.isActive);
  const suggested = departmentFor(choices, category);
  const departmentId = pickedId ?? (suggested && suggested.id !== currentId ? suggested.id : '');
  const department = choices.find((d) => d.id === departmentId);
  const fieldErrors = getFieldErrors(assign.error);
  const ai = issue.triage?.ai;
  const aiDisagrees = ai && ai.category !== issue.category && ai.category !== category;

  function submit(e) {
    e.preventDefault();
    if (!departmentId) return;
    assign.mutate(
      { departmentId, category, comment },
      { onSuccess: ({ message }) => onDone(`${message}. The person who reported it has been notified.`) },
    );
  }

  return (
    // @container: the two dropdowns sit side by side only when the form itself is wide
    // (in the review queue), not in the narrow column of a report's page.
    <form onSubmit={submit} noValidate className="@container mt-4 space-y-5">
      <FormAlert>
        {assign.isError && !fieldErrors.departmentId && !fieldErrors.comment ? assign.error.message : null}
      </FormAlert>

      <div className="grid gap-5 @lg:grid-cols-2">
        <div>
          <label htmlFor={`type-${issue.id}`} className="block font-semibold">
            Type of problem
          </label>
          <select
            id={`type-${issue.id}`}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={selectClasses}
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.short}
              </option>
            ))}
          </select>
          {aiDisagrees && (
            <p className="mt-1.5 text-sm text-ink-muted">
              The AI thought it shows {categoryOf(ai.category).short.toLowerCase()} ({Math.round(ai.confidence * 100)}% sure).{' '}
              <button type="button" onClick={() => setCategory(ai.category)} className="font-semibold text-sign hover:underline">
                Use {categoryOf(ai.category).short.toLowerCase()}
              </button>
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`dept-${issue.id}`} className="block font-semibold">
            Department
          </label>
          <select
            id={`dept-${issue.id}`}
            value={departmentId}
            onChange={(e) => setPickedId(e.target.value)}
            aria-invalid={fieldErrors.departmentId ? true : undefined}
            className={selectClasses}
          >
            <option value="" disabled>
              Choose a department
            </option>
            {choices.map((d) => (
              <option key={d.id} value={d.id} disabled={d.id === currentId}>
                {d.name}
                {d.id === currentId ? ' (has it now)' : ''}
              </option>
            ))}
          </select>
          {fieldErrors.departmentId && (
            <p className="mt-1.5 text-sm font-medium text-alert">{fieldErrors.departmentId}</p>
          )}
          {!fieldErrors.departmentId && !suggested && (
            <p className="mt-1.5 text-sm text-ink-muted">
              {category === 'other'
                ? 'Choose the department that should fix it.'
                : 'No department handles this type, so choose one.'}
            </p>
          )}
        </div>
      </div>

      <TextAreaField
        label="Note for the reporter (optional)"
        hint="Shown on the report's progress."
        rows={2}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        error={fieldErrors.comment}
      />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={!departmentId || assign.isPending}>
          {assign.isPending ? 'Sending…' : department ? `Send to ${department.name}` : 'Send'}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={assign.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
