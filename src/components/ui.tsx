import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import { X, Lock, Info } from 'lucide-react';

/*
 * Composants de base de MonMenu.
 * - Hiérarchie par la couleur des surfaces (crème / sable / blanc), pas par l'ombre (skill frontend-design).
 * - Retour à la pression `.press` : scale(.97) en 160 ms ease-out (emil-design-eng, apple-design).
 * - Survol actif seulement avec une souris (`future.hoverOnlyWhenSupported`, mobile-native).
 */

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger' | 'inverse';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-olive-500 text-white hover:bg-olive-600',
  // Terracotta : texte encre (4,9:1). Le blanc sur terracotta n'atteint que 3,3:1.
  accent: 'bg-terra-500 text-ink hover:bg-terra-400',
  secondary: 'bg-sand text-ink hover:bg-sand-300',
  ghost: 'text-ink-700 hover:bg-ink/[.05]',
  danger: 'bg-terra-50 text-terra-700 hover:bg-terra-100',
  inverse: 'bg-cream text-olive-800 hover:bg-white',
};
const SIZES = { sm: 'h-11 px-4 text-sm gap-1.5', md: 'h-12 px-5 text-[15px] gap-2', lg: 'h-14 px-7 text-base gap-2.5' };

export function btn(variant: Variant = 'primary', size: keyof typeof SIZES = 'md', extra = '') {
  return `press inline-flex items-center justify-center whitespace-nowrap rounded-full font-semibold disabled:opacity-45 disabled:pointer-events-none ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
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

/** Panneau : surface blanche sur crème, sans ombre. `tone` change la surface. */
export function Card({ className = '', children, as: Tag = 'div', tone = 'white' }: { className?: string; children: ReactNode; as?: 'div' | 'section' | 'article'; tone?: 'white' | 'sand' | 'olive' }) {
  const tones = { white: 'bg-white ring-1 ring-ink/[.06]', sand: 'bg-sand', olive: 'bg-olive-800 text-cream' };
  return <Tag className={`rounded-panel ${tones[tone]} ${className}`}>{children}</Tag>;
}

export function Chip({ active, onClick, children, className = '' }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`press inline-flex min-h-11 max-w-full shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-left text-sm font-semibold [overflow-wrap:anywhere] ${
        active ? 'bg-olive-800 text-cream' : 'bg-sand text-ink-700 hover:bg-sand-300'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({ tone = 'neutral', children, className = '' }: { tone?: 'neutral' | 'olive' | 'terra' | 'warn'; children: ReactNode; className?: string }) {
  const tones = {
    neutral: 'bg-ink/[.06] text-ink-700',
    olive: 'bg-olive-100 text-olive-800',
    terra: 'bg-terra-100 text-terra-700',
    warn: 'bg-[#FFF1CC] text-[#6B4E0E]',
  };
  return <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`}>{children}</span>;
}

export function DemoBadge({ label = 'Démonstration' }: { label?: string }) {
  return <Badge tone="warn">{label}</Badge>;
}

export function Notice({ tone = 'info', title, children, className = '' }: { tone?: 'info' | 'warn' | 'health'; title?: string; children: ReactNode; className?: string }) {
  const tones = {
    info: 'bg-olive-50 text-olive-800',
    warn: 'bg-[#FFF6DF] text-[#5A430C]',
    health: 'bg-terra-50 text-terra-700',
  };
  return (
    <div className={`flex gap-3 rounded-panel p-4 text-sm ${tones[tone]} ${className}`} role="note">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0 space-y-1">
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
      {hint && <p className="text-[13px] text-ink-500">{hint}</p>}
    </div>
  );
}

const inputCls = 'w-full rounded-field border-0 bg-white px-4 py-3 text-base text-ink ring-1 ring-ink/[.12] placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-olive-500';
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} ${props.className ?? ''}`} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputCls} min-h-[100px] ${props.className ?? ''}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235E6656%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_1rem_center] bg-no-repeat pr-10 ${props.className ?? ''}`} />;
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
      className={`relative h-8 w-[52px] shrink-0 rounded-full before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-[''] transition-colors duration-200 disabled:opacity-40 ${checked ? 'bg-olive-500' : 'bg-ink/20'}`}
    >
      <span
        className="absolute left-1 top-1 h-6 w-6 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.25)] transition-transform duration-200 ease-out"
        style={{ transform: checked ? 'translateX(20px)' : 'none' }}
      />
    </button>
  );
}

/**
 * Feuille (bottom sheet sur téléphone, fenêtre centrée sur ordinateur).
 * Entrée 340 ms courbe « drawer », sortie 200 ms : la sortie est plus rapide que l'entrée.
 * Même trajet à l'aller et au retour (apple-design §7). Transitions CSS, donc interruptibles.
 */
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    const t = window.setTimeout(() => setMounted(false), 200);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previouslyFocused = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!mounted) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6 print:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Fermer"
        tabIndex={-1}
        className={`absolute inset-0 bg-ink/45 transition-opacity ${shown ? 'opacity-100 duration-300' : 'opacity-0 duration-200'}`}
        onClick={onClose}
      />
      <div
        ref={ref}
        tabIndex={-1}
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
        className={`relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[1.75rem] bg-cream px-5 pt-3 shadow-sheet outline-none sm:rounded-[1.75rem] sm:px-7 sm:pt-6 ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        } transition-[transform,opacity] ${shown ? 'translate-y-0 opacity-100 duration-[340ms] ease-drawer sm:scale-100' : 'translate-y-full opacity-100 duration-200 ease-out sm:translate-y-3 sm:scale-[.98] sm:opacity-0'}`}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/15 sm:hidden" aria-hidden />
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="press -m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-ink/5" aria-label="Fermer">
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
    <div className="flex flex-col items-center rounded-panel bg-sand px-6 py-12 text-center">
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-cream text-olive-600">{icon}</div>}
      <p className="font-bold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-ink-500">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LockedPanel({ title, children, to = '/app/offres' }: { title: string; children?: ReactNode; to?: string }) {
  return (
    <div className="rounded-panel bg-olive-800 p-6 text-cream">
      <Lock className="mb-3 h-5 w-5 text-terra-300" aria-hidden />
      <p className="text-lg font-bold">{title}</p>
      {children && <div className="mt-1 max-w-prose text-sm text-cream/80">{children}</div>}
      <ButtonLink to={to} variant="accent" className="mt-5">
        Voir les offres
      </ButtonLink>
    </div>
  );
}

/** En-tête de page. Pas de sur-titre en capitales (frontend-design) : `eyebrow` est conservé pour compatibilité mais n'est plus affiché. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-title text-ink">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 print:hidden">{actions}</div>}
    </header>
  );
}

export function Logo({ className = '', light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-[-0.03em] ${light ? 'text-cream' : 'text-olive-800'} ${className}`}>
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <circle cx="16" cy="16" r="15" fill={light ? '#FAF7EF' : '#526B45'} />
        <path d="M7.5 15.5h17a8.5 8.5 0 0 1-17 0Z" fill="#CF7849" />
        <path d="M16 13.6c0-3.3 2-5.4 5-5.9-.2 3.2-2.2 5.4-5 5.9Z" fill={light ? '#526B45' : '#FAF7EF'} />
      </svg>
      <span className="text-[1.3rem]">MonMenu</span>
    </span>
  );
}
