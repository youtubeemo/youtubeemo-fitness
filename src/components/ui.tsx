import { useEffect, useId, useState, type ReactNode } from 'react';
import { LuCheck, LuChevronLeft, LuX } from 'react-icons/lu';
import { parseDecimal } from '../lib/format';
import { useStore } from '../lib/store';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

export function Header({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="pt-safe px-5 pb-3">
      {onBack && (
        <button
          onClick={onBack}
          className="-ml-2 mb-1 flex min-h-10 items-center gap-0.5 pr-3 text-[17px] text-accent"
          aria-label="Zurück"
        >
          <LuChevronLeft size={24} /> Zurück
        </button>
      )}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {subtitle && (
            <p className="text-[13px] font-semibold tracking-wide text-muted uppercase">{subtitle}</p>
          )}
          <h1 className="h-title truncate">{title}</h1>
        </div>
        {right}
      </div>
    </header>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="pb-nav animate-rise mx-auto max-w-xl">{children}</div>;
}

export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="px-4">
      <div className="flex items-center justify-between">
        <h2 className="h-section">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Ring({
  value,
  size = 64,
  stroke = 7,
  color = 'var(--app-accent)',
  children,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label}
      role="img"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--app-line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

export function Bar({
  value,
  color = 'var(--app-accent)',
  className,
}: {
  value: number;
  color?: string;
  className?: string;
}) {
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-line', className)}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${v * 100}%`, background: color }}
      />
    </div>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="animate-fade absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-sheet relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[28px] bg-card shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card2"
            aria-label="Schließen"
          >
            <LuX size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-4">{children}</div>
        {footer && <div className="pb-safe border-t border-line px-5 pt-3">{footer}</div>}
        {!footer && <div className="pb-safe" />}
      </div>
    </div>
  );
}

export function Confirm({
  open,
  title,
  text,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  text: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button className="btn" onClick={onClose}>
            Abbrechen
          </button>
          <button
            className={danger ? 'btn-danger' : 'btn-primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="text-[15px] text-muted">{text}</div>
    </Sheet>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  min,
  max,
  placeholder,
  className,
  integer,
}: {
  label?: string;
  value: number | undefined;
  onChange: (n: number | undefined) => void;
  suffix?: string;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
  integer?: boolean;
}) {
  const id = useId();
  const show = (v: number | undefined) =>
    v === undefined || Number.isNaN(v) ? '' : String(v).replace('.', ',');
  const [text, setText] = useState(show(value));
  const [err, setErr] = useState(false);
  useEffect(() => setText(show(value)), [value]);
  const commit = (t: string) => {
    if (t.trim() === '') {
      setErr(false);
      onChange(undefined);
      return;
    }
    const n = parseDecimal(t);
    const bad =
      n === null ||
      (min !== undefined && n < min) ||
      (max !== undefined && n > max) ||
      (!!integer && !Number.isInteger(n));
    setErr(bad);
    if (!bad) onChange(n!);
  };
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={id}
          className={cx('input num pr-12', err && 'border-danger')}
          inputMode={integer ? 'numeric' : 'decimal'}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value);
            setErr(false);
          }}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-invalid={err}
        />
        {suffix && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">
            {suffix}
          </span>
        )}
      </div>
      {err && (
        <p className="mt-1 text-xs text-danger">
          Bitte gültige Zahl eingeben{min !== undefined && max !== undefined ? ` (${min}–${max})` : ''}.
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  type?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input
        id={id}
        className="input"
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  small,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  small?: boolean;
}) {
  return (
    <div className="flex rounded-2xl bg-card2 p-1" role="tablist">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-xl px-2 font-semibold transition',
            small ? 'min-h-8 text-[13px]' : 'min-h-9 text-sm',
            o.value === value ? 'bg-card text-fg shadow' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (b: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 py-1">
      <span>
        <span className="block text-[15px]">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className={cx(
          'relative h-[31px] w-[51px] shrink-0 rounded-full transition',
          checked ? 'bg-accent' : 'bg-line',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-accent',
        )}
      >
        <span
          className={cx(
            'absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-all',
            checked ? 'left-[22px]' : 'left-[2px]',
          )}
        />
      </span>
    </label>
  );
}

export function Check({
  done,
  onClick,
  label,
  size = 28,
}: {
  done: boolean;
  onClick: () => void;
  label: string;
  size?: number;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={done}
      aria-label={label}
      className={cx(
        'flex shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90',
        done ? 'animate-pop border-accent bg-accent text-accent-ink' : 'border-line',
      )}
      style={{ width: size, height: size }}
    >
      {done && <LuCheck size={size * 0.6} strokeWidth={3} />}
    </button>
  );
}

export function Rating({
  value,
  onChange,
  labels,
}: {
  value: number;
  onChange: (n: number) => void;
  labels: [string, string];
}) {
  return (
    <div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            onClick={() => onChange(n)}
            className={cx(
              'h-10 flex-1 rounded-xl text-sm font-semibold transition',
              n === value ? 'bg-accent text-accent-ink' : 'bg-card2 text-muted',
            )}
            aria-pressed={n === value}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{labels[0]}</span>
        <span>{labels[1]}</span>
      </div>
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  sub,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-medium text-muted">{label}</p>
      <p className="num text-[22px] leading-tight font-bold">
        {value}
        {unit && <span className="ml-0.5 text-sm font-semibold text-muted">{unit}</span>}
      </p>
      {sub && <p className="text-[12px] text-muted">{sub}</p>}
    </div>
  );
}

export function Note({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'ok';
  children: ReactNode;
}) {
  const map = {
    info: 'bg-info/10 text-info',
    warn: 'bg-warn/12 text-warn',
    danger: 'bg-danger/12 text-danger',
    ok: 'bg-accent-soft text-accent',
  };
  return <div className={cx('rounded-2xl px-4 py-3 text-[14px] leading-snug', map[tone])}>{children}</div>;
}

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),12px)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cx(
            'animate-rise rounded-2xl px-4 py-3 text-sm font-semibold shadow-xl backdrop-blur',
            t.tone === 'ok' && 'bg-accent text-accent-ink',
            t.tone === 'info' && 'bg-card2 text-fg',
            t.tone === 'warn' && 'bg-warn text-black',
          )}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-card px-4 py-6 text-center text-sm text-muted">{children}</p>;
}
