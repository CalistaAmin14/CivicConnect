import { ButtonLink } from '../components/ui/Button.jsx';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-20">
      <h1 className="text-4xl font-extrabold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-ink-muted">The link may be broken, or the page may have moved.</p>
      <ButtonLink to="/" className="mt-8">
        Go to the home page
      </ButtonLink>
    </div>
  );
}
