"use client";

import { CircleAlert } from "lucide-react";

/** Shared, accessible form controls for checkout and booking. */

const control =
  "w-full rounded-xl border bg-panel px-3.5 text-base text-ink placeholder:text-muted transition-colors focus:border-brand focus:outline-none focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-brand/40";

export function Field({
  id,
  label,
  error,
  hint,
  optional,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-danger">
          <CircleAlert size={14} aria-hidden /> {error}
        </p>
      )}
    </div>
  );
}

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & { id: string; error?: string; hint?: string };

export function TextInput({ id, error, hint, className = "", ...rest }: InputProps) {
  return (
    <input
      id={id}

      aria-invalid={!!error || undefined}
      aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
      className={`${control} min-h-12 ${error ? "border-danger" : "border-line"} ${className}`}
      {...rest}
    />
  );
}

export function SelectInput({
  id,
  error,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & { id: string; error?: string }) {
  return (
    <select
      id={id}

      aria-invalid={!!error || undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`${control} min-h-12 ${error ? "border-danger" : "border-line"}`}
      {...rest}
    >
      {children}
    </select>
  );
}

export function TextArea({ id, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { id: string }) {
  return <textarea id={id} rows={3} className={`${control} border-line py-3`} {...rest} />;
}

/** Large tappable radio card. */
export function ChoiceCard({
  name,
  value,
  checked,
  onChange,
  title,
  text,
  icon,
  disabled,
  tag,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  title: string;
  text?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  tag?: string;
}) {
  return (
    <label
      className={`relative flex min-h-16 items-start gap-3 rounded-xl border p-3.5 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
        disabled ? "cursor-not-allowed border-line bg-surface opacity-70" : checked ? "cursor-pointer border-brand bg-brand-50" : "cursor-pointer border-line bg-panel hover:border-brand/60"
      }`}
    >
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={() => onChange(value)} className="sr-only" />
      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${checked ? "border-brand" : "border-line"}`}>
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
      </span>
      {icon && <span className="mt-px shrink-0 text-accent">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">
          {title}
          {tag && <span className="rounded bg-surface px-1.5 py-px text-[11px] font-semibold text-muted ring-1 ring-line">{tag}</span>}
        </span>
        {text && <span className="mt-0.5 block text-[13px] leading-snug text-copy">{text}</span>}
      </span>
    </label>
  );
}

/** Focus the first invalid field after a failed submit. */
export function focusFirstError(form: HTMLElement | null) {
  const el = form?.querySelector<HTMLElement>('[aria-invalid="true"]');
  if (el) {
    el.focus();
    el.scrollIntoView({ block: "center", behavior: "smooth" });
  }
}
