// A plain message in place of a page: loading, no access, can't reach the server.
export default function PageStatus({ children }) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-20 text-ink-muted" role="status">
      {children}
    </div>
  );
}
