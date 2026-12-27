import { Link } from 'react-router';

const base =
  'inline-flex items-center justify-center gap-2 rounded-md font-bold transition-colors ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

const variants = {
  // Yellow like a road sign, with a slightly darker bottom edge so it reads as pressable.
  primary:
    'bg-marking text-asphalt shadow-[inset_0_-2px_0_rgba(0,0,0,0.14)] hover:bg-marking-deep',
  secondary: 'bg-white text-ink ring-1 ring-ink/20 hover:bg-concrete-deep',
  ghost: 'text-ink hover:bg-ink/5',
  danger: 'bg-alert text-white hover:bg-alert/90',
};

const sizes = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5',
};

function classes(variant, size, className) {
  return [base, variants[variant], sizes[size], className].filter(Boolean).join(' ');
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }) {
  return <button type={type} className={classes(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant = 'primary', size = 'md', className, ...props }) {
  return <Link className={classes(variant, size, className)} {...props} />;
}
