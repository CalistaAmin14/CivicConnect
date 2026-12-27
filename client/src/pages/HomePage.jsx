import { CircleHelp, Construction, Droplet, Lightbulb, Trash2, Waves } from 'lucide-react';
import { ButtonLink } from '../components/ui/Button.jsx';
import StepDot from '../components/StepDot.jsx';
import { useCurrentUser } from '../hooks/useAuth.js';

const steps = [
  {
    title: 'Take a photo',
    body: 'Snap the problem where you see it. The location comes from the photo or your phone.',
  },
  {
    title: 'Check the details',
    body: 'AI suggests what the problem is and how serious it looks. Change anything it got wrong.',
  },
  {
    title: 'It reaches the right team',
    body: "Roads, sanitation, street lighting or water: the report lands in that department's queue.",
  },
  {
    title: "Follow it until it's fixed",
    body: 'Every status change shows up on your report, from received to resolved.',
  },
];

const categories = [
  { icon: Construction, name: 'Potholes and damaged roads' },
  { icon: Trash2, name: 'Garbage and overflowing bins' },
  { icon: Lightbulb, name: 'Broken streetlights' },
  { icon: Droplet, name: 'Leaking water pipes' },
  { icon: Waves, name: 'Blocked or overflowing drains' },
  { icon: CircleHelp, name: 'Anything else that needs fixing' },
];

export default function HomePage() {
  const { data: user } = useCurrentUser();
  // Citizens go straight to the form. Staff have no form, and visitors sign up first.
  const reportHref = !user ? '/register' : user.role === 'citizen' ? '/report' : '/dashboard';

  return (
    <>
      {/* Hero: the promise on the left, a report being tracked on the right */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-14 md:grid-cols-12 md:py-20">
        <div className="md:col-span-7">
          <h1 className="text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.02em] text-balance md:text-[3.75rem]">
            Report a problem on your street. Track it until it&apos;s fixed.
          </h1>
          <p className="mt-6 max-w-[36rem] text-lg text-ink-muted">
            Take a photo of a pothole, an overflowing bin, a broken streetlight or a leaking pipe.
            CivicConnect adds the location, works out which department handles it, and keeps you
            updated.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink to={reportHref}>Report a problem</ButtonLink>
            <ButtonLink to="/map" variant="secondary">
              See reports on the map
            </ButtonLink>
          </div>
        </div>

        <div className="md:col-span-5">
          <ExampleReport />
        </div>
      </section>

      {/* The road: the one bold moment on the page */}
      <section aria-labelledby="how-heading" className="bg-asphalt text-white">
        <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
          <h2 id="how-heading" className="text-3xl font-extrabold tracking-tight md:text-4xl">
            How a report travels
          </h2>
          <p className="mt-3 max-w-xl text-white/75">
            From your phone to the people who fix it, in four stops.
          </p>

          <div className="relative mt-12">
            <div
              aria-hidden="true"
              className="lane-marking absolute inset-x-0 top-[19px] hidden h-1.5 md:block"
            />
            <div
              aria-hidden="true"
              className="lane-marking-vertical absolute inset-y-0 left-[19px] w-1.5 md:hidden"
            />
            <ol className="relative grid gap-10 md:grid-cols-4 md:gap-8">
              {steps.map((step, i) => (
                <li key={step.title} className="relative pl-16 md:pl-0">
                  <span className="absolute left-0 top-0 flex size-11 items-center justify-center rounded-full bg-marking text-lg font-extrabold text-asphalt ring-4 ring-asphalt md:static">
                    {i + 1}
                  </span>
                  <h3 className="text-lg font-bold md:mt-5">{step.title}</h3>
                  <p className="mt-1.5 text-white/75">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="report-heading" className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <h2 id="report-heading" className="text-3xl font-extrabold tracking-tight md:text-4xl">
          What you can report
        </h2>
        <ul className="mt-8 grid gap-x-10 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map(({ icon: Icon, name }) => (
            <li key={name} className="flex items-center gap-3 border-b border-ink/10 py-4">
              <Icon className="size-6 shrink-0 text-sign" strokeWidth={1.75} aria-hidden="true" />
              <span className="font-semibold">{name}</span>
            </li>
          ))}
        </ul>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-6 rounded-xl bg-white px-6 py-6 ring-1 ring-ink/10 md:px-8">
          <p className="text-xl font-bold">Seen something on your street today?</p>
          <ButtonLink to={reportHref}>Report a problem</ButtonLink>
        </div>
      </section>
    </>
  );
}

const timeline = [
  { label: 'Report received', time: '9:12 am', state: 'done' },
  { label: 'Sent to Roads & Infrastructure', time: '9:12 am', state: 'done' },
  { label: 'Repair crew on the way', time: '2:40 pm', state: 'current' },
  { label: 'Fixed', time: null, state: 'pending' },
];

// A sample report, to show what a citizen sees after reporting.
function ExampleReport() {
  return (
    <figure className="overflow-hidden rounded-2xl bg-white shadow-[0_18px_40px_-24px_rgba(32,37,42,0.45)] ring-1 ring-ink/10">
      <MiniMap />
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span className="rounded bg-concrete px-2 py-0.5">Pothole</span>
          <span className="rounded bg-alert/10 px-2 py-0.5 text-alert">High severity</span>
        </div>
        <p className="mt-3 text-xl font-bold leading-snug">Deep pothole outside the bus stand</p>
        <p className="mt-1 text-sm text-ink-muted">MG Road, near City Bus Stand</p>

        <ol className="relative mt-6 space-y-4" aria-label="Report status">
          <span aria-hidden="true" className="absolute bottom-2 left-[9.5px] top-2 w-px bg-ink/15" />
          {timeline.map((item, i) => (
            <li
              key={item.label}
              className="tick-in relative flex items-center gap-3"
              style={{ animationDelay: `${250 + i * 220}ms` }}
            >
              <StepDot state={item.state} />
              <span
                className={`flex-1 text-sm ${
                  item.state === 'pending' ? 'text-ink-muted' : 'font-semibold'
                }`}
              >
                {item.label}
                {item.state === 'current' && <span className="sr-only"> (current step)</span>}
              </span>
              {item.time && (
                <span className="text-sm tabular-nums text-ink-muted">{item.time}</span>
              )}
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="sr-only">Example of a report being tracked</figcaption>
    </figure>
  );
}


function MiniMap() {
  return (
    <svg
      viewBox="0 0 400 150"
      className="block h-auto w-full"
      role="img"
      aria-label="Map with a pin on MG Road"
    >
      <rect width="400" height="150" fill="var(--color-concrete-deep)" />
      <g stroke="#ffffff">
        <line x1="90" y1="0" x2="90" y2="150" strokeWidth="10" />
        <line x1="250" y1="0" x2="250" y2="150" strokeWidth="10" />
        <line x1="0" y1="34" x2="400" y2="34" strokeWidth="6" />
        <line x1="335" y1="0" x2="335" y2="150" strokeWidth="6" />
      </g>
      <rect x="268" y="46" width="52" height="34" rx="4" fill="#cbd8c3" />
      <rect x="0" y="92" width="400" height="22" fill="var(--color-asphalt-soft)" />
      <line
        x1="0"
        y1="103"
        x2="400"
        y2="103"
        stroke="var(--color-marking)"
        strokeWidth="2"
        strokeDasharray="14 10"
      />
      <g transform="translate(160 56)">
        <path
          d="M14 0C6.3 0 0 6.1 0 13.7 0 24 14 40 14 40s14-16 14-26.3C28 6.1 21.7 0 14 0Z"
          fill="var(--color-alert)"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <circle cx="14" cy="13.5" r="5" fill="#ffffff" />
      </g>
      <text x="14" y="136" fontSize="12" fontWeight="700" fill="var(--color-ink-muted)">
        MG Road
      </text>
    </svg>
  );
}
