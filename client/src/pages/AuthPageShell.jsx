// Shared frame for the login, register and password pages.
export default function AuthPageShell({ title, intro, children, footer }) {
  return (
    <div className="mx-auto w-full max-w-md px-6 py-14 md:py-20">
      <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-ink-muted">{intro}</p>
      {children && <div className="mt-8">{children}</div>}
      <p className="mt-8 border-t border-ink/10 pt-6 text-ink-muted">{footer}</p>
    </div>
  );
}
