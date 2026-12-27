// A road warning sign with a map pin: "there's a problem, here".
export default function Logo({ className = 'size-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect
        x="5.5"
        y="5.5"
        width="21"
        height="21"
        rx="4"
        transform="rotate(45 16 16)"
        fill="var(--color-marking)"
        stroke="var(--color-asphalt)"
        strokeWidth="2"
      />
      <path
        d="M16 8.6a4.6 4.6 0 0 0-4.6 4.6c0 3.5 4.6 8.2 4.6 8.2s4.6-4.7 4.6-8.2A4.6 4.6 0 0 0 16 8.6Z"
        fill="var(--color-asphalt)"
      />
      <circle cx="16" cy="13.2" r="1.7" fill="var(--color-marking)" />
    </svg>
  );
}
