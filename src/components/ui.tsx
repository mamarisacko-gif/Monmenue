import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { X, Lock, Info } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-olive-500 text-white hover:bg-olive-600 shadow-sm',
  accent: 'bg-terra-500 text-white hover:bg-terra-600 shadow-sm',
  secondary: 'bg-white text-ink ring-1 ring-ink/10 hover:ring-ink/20 hover:bg-cream-100',
  ghost: 'text-ink-700 hover:bg-ink/5',
  danger: 'bg-white text-terra-700 ring-1 ring-terra-300 hover:bg-terra-50',
};
const SIZES = { sm: 'h-9 px-3 text-sm gap-1.5', md: 'h-11 px-5 text-[15px] gap-2', lg: 'h-13 px-7 text-base gap-2 py-3.5' };

export function btn(variant: Variant = 'primary', size: keyof typeof SIZES = 'md', extra = '') {
  return `inline-flex items-center justify-center rounded-full font-semibold transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-olive-400 focus-visible:ring-offset-2 ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({ variant = 'primary', size = 'md', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZES }) {
  return <button type="button" {...props} className={btn(variant, size, className)} />;
}

export function ButtonLink({ to, variant = 'primary', size = 'md', className = '', children }: { to: string; variant?: Variant; size?: keyof typeof SIZES; className?: string; children: ReactNode }) {
  return (
    <Link to={to} className={btn(variant, size, className)}>
      {children}
    </Link>
  );
}

export function Card({ className = '', children, as: Tag = 'div' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article' }) {
  return <Tag className={`rounded-3xl bg-white shadow-card ring-1 ring-ink/[.04] ${className}`}>{children}</Tag>;
}

export function Chip({ active, onClick, children, className = '' }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition ${
        active ? 'bg-olive-500 text-white' : 'bg-white text-ink-700 ring-1 ring-ink/10 hover:ring-ink/25'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', children, className = '' }: { tone?: 'neutral' | 'olive' | 'terra' | 'warn'; children: ReactNode; className?: string }) {
  const tones = {
    neutral: 'bg-ink/[.06] text-ink-700',
    olive: 'bg-olive-100 text-olive-700',
    terra: 'bg-terra-100 text-terra-700',
    warn: 'bg-[#FFF3D6] text-[#7A5A12]',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}

export function DemoBadge({ label = 'Démonstration' }: { label?: string }) {
  return (
    <Badge tone="warn" className="whitespace-nowrap">
      {label}
    </Badge>
  );
}

export function Notice({ tone = 'info', title, children, className = '' }: { tone?: 'info' | 'warn' | 'health'; title?: string; children: ReactNode; className?: string }) {
  const tones = {
    info: 'bg-olive-50 ring-olive-200 text-olive-800',
    warn: 'bg-[#FFF7E4] ring-[#F1DDA8] text-[#5E4610]',
    health: 'bg-terra-50 ring-terra-100 text-terra-700',
  };
  return (
    <div className={`flex gap-3 rounded-2xl p-4 text-sm ring-1 ${tones[tone]} ${className}`} role="note">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink-700">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

const inputCls = 'w-full rounded-2xl border-0 bg-white px-4 py-3 text-[15px] text-ink ring-1 ring-ink/10 placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-olive-400';
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} min-h-[100px] ${props.className ?? ''}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2361655B%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_1rem_center] bg-no-repeat pr-10 ${props.className ?? ''}`} />;
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-40 ${checked ? 'bg-olive-500' : 'bg-ink/15'}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
    </button>
  );
}

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center print:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Fermer" className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className={`relative max-h-[92dvh] w-full animate-rise overflow-y-auto rounded-t-4xl bg-cream p-5 shadow-lift outline-none sm:rounded-4xl sm:p-7 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="-m-2 rounded-full p-2 text-ink-500 hover:bg-ink/5" aria-label="Fermer">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-white/60 px-6 py-12 text-center ring-1 ring-dashed ring-ink/10">
      {icon && <div className="mb-3 rounded-2xl bg-olive-50 p-3 text-olive-600">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-ink-500">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LockedPanel({ title, children, to = '/app/offres' }: { title: string; children?: ReactNode; to?: string }) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-olive-500 to-olive-700 p-6 text-white">
      <div className="mb-2 inline-flex rounded-xl bg-white/15 p-2">
        <Lock className="h-5 w-5" aria-hidden />
      </div>
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="mt-1 text-sm text-white/85">{children}</div>}
      <ButtonLink to={to} variant="accent" className="mt-4">
        Voir les offres
      </ButtonLink>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-bold uppercase tracking-[.14em] text-terra-600">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
    </header>
  );
}

export function Logo({ className = '', light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${light ? 'text-cream' : 'text-ink'} ${className}`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="#526B45" />
        <circle cx="16" cy="16" r="10.5" fill="#FAF7EF" />
        <path d="M8.6 16.5h14.8a7.4 7.4 0 0 1-14.8 0Z" fill="#CF7849" />
        <path d="M16 14.2c0-3 1.9-5 4.6-5.4-.2 2.9-2 4.9-4.6 5.4Z" fill="#526B45" />
      </svg>
      <span className="text-xl">
        Mon<span className="text-terra-500">Menu</span>
      </span>
    </span>
  );
}
