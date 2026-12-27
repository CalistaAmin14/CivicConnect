import { Check, X } from 'lucide-react';

// The marker beside each step of a report's timeline.
//   done: green tick   current: yellow, where the report is now
//   closed: rejected   pending: an empty ring, still to come
export default function StepDot({ state }) {
  if (state === 'done') {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-fixed text-white">
        <Check className="size-3" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-marking ring-4 ring-marking/25">
        <span className="size-2 rounded-full bg-asphalt" />
      </span>
    );
  }
  if (state === 'closed') {
    return (
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-alert text-white">
        <X className="size-3" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return <span className="block size-5 shrink-0 rounded-full bg-white ring-2 ring-inset ring-ink/20" />;
}
