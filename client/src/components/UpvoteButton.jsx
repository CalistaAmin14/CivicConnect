import { Check, Plus } from 'lucide-react';
import { Button } from './ui/Button.jsx';
import { useUpvote } from '../hooks/useIssues.js';

// "Affects me too": a toggle. Pressed means this citizen's +1 is counted on the report.
export default function UpvoteButton({ issue, size = 'md' }) {
  const upvote = useUpvote(issue.id);
  const Icon = issue.hasUpvoted ? Check : Plus;

  return (
    <div>
      <Button
        size={size}
        variant="secondary"
        aria-pressed={issue.hasUpvoted}
        disabled={upvote.isPending}
        onClick={() => upvote.mutate(!issue.hasUpvoted)}
        className="aria-pressed:bg-sign aria-pressed:text-white aria-pressed:ring-sign aria-pressed:hover:bg-sign"
      >
        <Icon className="size-4" aria-hidden="true" />
        Affects me too
      </Button>
      {upvote.error && (
        <p className="mt-1 text-sm font-medium text-alert" role="alert">
          {upvote.error.message}
        </p>
      )}
    </div>
  );
}
