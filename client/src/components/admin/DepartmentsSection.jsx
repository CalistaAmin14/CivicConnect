import { useState } from 'react';
import { CircleCheck, Plus } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { FormAlert, TextField } from '../ui/TextField.jsx';
import { useCreateDepartment, useDepartments, useUpdateDepartment } from '../../hooks/useAdmin.js';
import { getFieldErrors } from '../../lib/api.js';
import { CATEGORIES, categoryOf } from '../../lib/issues.js';

// "Other problem" always goes to the review queue, so no department can take it.
const ROUTABLE = CATEGORIES.filter((c) => c.value !== 'other');

export default function DepartmentsSection() {
  const { data: departments, isPending, isError, error } = useDepartments();
  const [editing, setEditing] = useState(null); // a department id, 'new', or null
  const [message, setMessage] = useState('');

  const unhandled = ROUTABLE.filter((c) => !departments?.some((d) => d.isActive && d.categories.includes(c.value)));
  const start = (id) => {
    setEditing(id);
    setMessage('');
  };
  const saved = (text) => {
    setEditing(null);
    setMessage(text);
  };

  return (
    <section aria-labelledby="departments-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="departments-heading" className="text-2xl font-bold">
            Departments
          </h2>
          <p className="mt-1 text-ink-muted">A new report goes straight to the department that handles its type.</p>
        </div>
        {editing !== 'new' && departments && (
          <Button size="sm" onClick={() => start('new')}>
            <Plus className="size-4" aria-hidden="true" />
            Add department
          </Button>
        )}
      </div>

      {message && (
        <p role="status" className="mt-4 flex items-start gap-2 font-medium text-fixed">
          <CircleCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {message}
        </p>
      )}
      {isPending && <p className="mt-6 text-ink-muted" role="status">Loading departments…</p>}
      {isError && <p className="mt-6 font-medium text-alert" role="alert">{error.message}</p>}

      {editing === 'new' && (
        <div className="mt-6 rounded-xl bg-white p-5 ring-2 ring-sign sm:p-6">
          <h3 className="text-lg font-bold">New department</h3>
          <DepartmentForm departments={departments} onCancel={() => setEditing(null)} onSaved={saved} />
        </div>
      )}

      {departments && (
        <p className="mt-4 text-sm text-ink-muted">
          {unhandled.length > 0 &&
            `No department handles ${unhandled.map((c) => c.short.toLowerCase()).join(', ')}, so those reports wait in the review queue, like every "other problem". `}
          {unhandled.length === 0 && 'Reports of an "other problem" wait in the review queue for you to send on.'}
        </p>
      )}

      {departments?.length > 0 && (
        <ul className="mt-4 divide-y divide-ink/10 rounded-xl bg-white ring-1 ring-ink/10">
          {departments.map((d) => (
            <li key={d.id} className="px-4 py-4 sm:px-5">
              {editing === d.id ? (
                <>
                  <h3 className="text-lg font-bold">Edit {d.name}</h3>
                  <DepartmentForm department={d} departments={departments} onCancel={() => setEditing(null)} onSaved={saved} />
                </>
              ) : (
                <DepartmentRow department={d} onEdit={() => start(d.id)} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DepartmentRow({ department: d, onEdit }) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-bold">{d.name}</span>
          <span className="rounded bg-concrete px-1.5 py-0.5 text-xs font-semibold">{d.code}</span>
          {!d.isActive && (
            <span className="rounded bg-concrete-deep px-1.5 py-0.5 text-xs font-semibold text-ink-muted">Switched off</span>
          )}
        </p>
        <p className="mt-1 text-sm">
          {d.categories.length > 0
            ? `Handles ${d.categories.map((c) => categoryOf(c).short.toLowerCase()).join(', ')}`
            : 'Handles no types of problem yet'}
        </p>
        <p className="text-sm text-ink-muted">
          {plural(d.officerCount, 'officer')}, {plural(d.openCount, 'open report')}
          {d.email ? `, ${d.email}` : ''}
        </p>
      </div>
      <Button variant="secondary" size="sm" onClick={onEdit} aria-label={`Edit ${d.name}`}>
        Edit
      </Button>
    </div>
  );
}

// Adds a department (no `department` given) or edits one.
function DepartmentForm({ department, departments, onCancel, onSaved }) {
  const isNew = !department;
  const create = useCreateDepartment();
  const update = useUpdateDepartment();
  const save = isNew ? create : update;
  const errors = getFieldErrors(save.error);

  const [name, setName] = useState(department?.name ?? '');
  const [code, setCode] = useState('');
  const [email, setEmail] = useState(department?.email ?? '');
  const [categories, setCategories] = useState(department?.categories ?? []);
  const [isActive, setIsActive] = useState(department?.isActive ?? true);

  // Which other department (switched on) already handles each type
  const takenBy = (category) =>
    departments?.find((d) => d.id !== department?.id && d.isActive && d.categories.includes(category));

  function toggle(category, checked) {
    setCategories((list) => (checked ? [...list, category] : list.filter((c) => c !== category)));
  }

  function submit(e) {
    e.preventDefault();
    const data = isNew ? { name, code, email, categories } : { id: department.id, name, email, categories, isActive };
    save.mutate(data, {
      onSuccess: ({ department: d }) => onSaved(isNew ? `Added ${d.name}.` : `Saved ${d.name}.`),
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-5">
      <FormAlert>{save.isError && Object.keys(errors).length === 0 ? save.error.message : null}</FormAlert>
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={80} />
        {isNew && (
          <TextField
            label="Code"
            hint="Short and permanent, e.g. PARKS"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            error={errors.code}
            maxLength={20}
            autoCapitalize="characters"
          />
        )}
        <TextField
          label="Email (optional)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
      </div>

      <fieldset>
        <legend className="font-semibold">Types of problem it handles</legend>
        <p className="mt-0.5 text-sm text-ink-muted">
          Each type goes to one department. To move a type, remove it from the other department first.
        </p>
        <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {ROUTABLE.map((c) => {
            const other = takenBy(c.value);
            return (
              <label key={c.value} className={`flex items-start gap-2.5 ${other ? 'text-ink-muted' : 'cursor-pointer'}`}>
                <input
                  type="checkbox"
                  checked={categories.includes(c.value)}
                  disabled={Boolean(other)}
                  onChange={(e) => toggle(c.value, e.target.checked)}
                  className="mt-1 size-4 accent-sign"
                />
                <span>
                  {c.short}
                  {other && <span className="block text-sm">Handled by {other.name}</span>}
                </span>
              </label>
            );
          })}
        </div>
        {errors.categories && <p className="mt-1.5 text-sm font-medium text-alert">{errors.categories}</p>}
      </fieldset>

      {!isNew && (
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="mt-1 size-4 accent-sign"
          />
          <span>
            <span className="font-semibold">Takes new reports</span>
            <span className="block text-sm text-ink-muted">
              A switched-off department gets no new reports. The ones it already has stay in its queue until you move
              them.
            </span>
          </span>
        </label>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : isNew ? 'Add department' : 'Save changes'}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={save.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
