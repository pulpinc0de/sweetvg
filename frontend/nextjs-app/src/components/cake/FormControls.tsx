import type { ReactNode } from "react";

export const fieldClass =
  "min-h-12 w-full rounded-[14px] border border-line-strong bg-paper px-4 text-base text-ink placeholder:text-[#8a6a58] focus:border-terracotta focus:outline-2 focus:outline-[#f2c9b8] aria-[invalid=true]:border-[#c9573a]";

export const primaryButtonClass =
  "min-h-12 rounded-full bg-terracotta px-6 text-[15px] font-semibold text-white hover:bg-terracotta-dark disabled:cursor-not-allowed disabled:opacity-45";

export const outlineButtonClass =
  "min-h-12 rounded-full border-[1.5px] border-terracotta px-5 text-[15px] font-semibold text-terracotta-text hover:bg-blush";

interface FormSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function FormSection({ title, description, children }: FormSectionProps) {
  return (
    <section className="rounded-[20px] border border-line bg-paper p-5 sm:p-7">
      <h2 className="font-serif text-[26px] leading-[1.15]">{title}</h2>
      {description && <p className="mt-1.5 max-w-[60ch] text-[15px] text-ink-soft">{description}</p>}
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </section>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm font-medium text-[#9a2f12]">
      {message}
    </p>
  );
}

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, htmlFor, error, hint, children }: FieldProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[15px] font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-sm text-ink-soft">{hint}</p>}
      <FieldError id={`${htmlFor}-error`} message={error} />
    </div>
  );
}

interface ChoiceChipsProps {
  legend: string;
  name: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function ChoiceChips({ legend, name, options, value, onChange, error }: ChoiceChipsProps) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-2 text-[15px] font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((option) => (
          <label key={option} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-[46px] items-center rounded-full border-[1.5px] border-line-strong bg-cream px-5 text-[15.5px] font-medium hover:border-terracotta peer-checked:border-ink peer-checked:bg-ink peer-checked:text-cream peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-terracotta">
              {option}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={`${name}-error`} message={error} />
    </fieldset>
  );
}
