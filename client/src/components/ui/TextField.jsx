import { useId } from 'react';

// Ids that tie the label, hint and error message to the input for screen readers.
function useFieldIds(id, hint, error) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return { inputId, hintId, errorId, describedBy };
}

function FieldShell({ label, hint, error, ids, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={ids.inputId} className="block font-semibold">
        {label}
      </label>
      {hint && (
        <p id={ids.hintId} className="mt-0.5 text-sm text-ink-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={ids.errorId} className="mt-1.5 text-sm font-medium text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

const controlClasses = (error) =>
  [
    'mt-1.5 block w-full rounded-md border bg-white px-3 text-base',
    'outline-none transition-colors focus:border-sign focus:ring-2 focus:ring-sign/30',
    error ? 'border-alert' : 'border-ink/25',
  ].join(' ');

// Label above, optional hint, input, and an error message.
export function TextField({ label, hint, error, id, className, ...inputProps }) {
  const ids = useFieldIds(id, hint, error);
  return (
    <FieldShell label={label} hint={hint} error={error} ids={ids} className={className}>
      <input
        id={ids.inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={`${controlClasses(error)} h-11`}
        {...inputProps}
      />
    </FieldShell>
  );
}

// The same, with a multi-line text box.
export function TextAreaField({ label, hint, error, id, className, rows = 4, ...inputProps }) {
  const ids = useFieldIds(id, hint, error);
  return (
    <FieldShell label={label} hint={hint} error={error} ids={ids} className={className}>
      <textarea
        id={ids.inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={`${controlClasses(error)} py-2.5`}
        {...inputProps}
      />
    </FieldShell>
  );
}

export function FormAlert({ children }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className="rounded-md border border-alert/30 bg-alert/5 px-4 py-3 text-sm font-medium text-alert"
    >
      {children}
    </div>
  );
}
