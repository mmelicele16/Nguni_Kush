import type { InputHTMLAttributes, ReactNode } from "react";

export const inputClass =
  "w-full rounded-xl border bg-forest-950 px-4 py-3 text-sm text-bone-100 placeholder:text-bone-300/40 transition focus:border-gold-500 aria-[invalid=true]:border-red-400/70";

export function Field({
  label,
  name,
  error,
  hint,
  children,
  ...input
}: {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  children?: ReactNode;
} & InputHTMLAttributes<HTMLInputElement>) {
  const errId = `${name}-error`;
  const hintId = `${name}-hint`;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium text-bone-100">
        {label}
      </label>
      {children ?? (
        <input
          id={name}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={[error ? errId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined}
          className={`${inputClass} ${error ? "border-red-400/70" : "border-white/15"}`}
          {...input}
        />
      )}
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-bone-300/70">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} role="alert" className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
