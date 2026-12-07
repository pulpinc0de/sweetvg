"use client";

import {
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useState,
} from "react";

import { Input } from "@/components/primitivos/input";
import { Textarea } from "@/components/primitivos/textarea";

// El selector nativo se ve igual que los demás campos (shadcn Input), pero conserva sus <option>.
const CLASES_SELECTOR =
  "min-h-11 w-full rounded-4xl border border-input bg-card px-4 py-2 text-base text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 md:text-sm";

interface EnvolturaProps {
  id: string;
  etiqueta: string;
  error?: string;
  ayuda?: string;
  obligatorio?: boolean;
  children: ReactNode;
}

/** Etiqueta, control, texto de ayuda y error del campo, enlazados para lectores de pantalla. */
export function Envoltura({ id, etiqueta, error, ayuda, obligatorio, children }: EnvolturaProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {etiqueta}
        {obligatorio && (
          <span aria-hidden="true" className="text-terracotta">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {ayuda && !error && (
        <p id={`${id}-ayuda`} className="text-sm text-ink-soft">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function describirPor(id: string, error?: string, ayuda?: string): string | undefined {
  if (error) return `${id}-error`;
  if (ayuda) return `${id}-ayuda`;
  return undefined;
}

interface CampoTextoProps extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  ref?: Ref<HTMLInputElement>;
}

export function CampoTexto({
  etiqueta,
  error,
  ayuda,
  className = "",
  required,
  ...resto
}: CampoTextoProps) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={required}>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={describirPor(id, error, ayuda)}
        className={`min-h-11 bg-card px-4 ${className}`}
        {...resto}
      />
    </Envoltura>
  );
}

/** Campo de contraseña con un botón para ver lo que se escribe. */
export function CampoContrasena({
  etiqueta,
  error,
  ayuda,
  required,
  className = "",
  ...resto
}: Omit<CampoTextoProps, "type">) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={required}>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describirPor(id, error, ayuda)}
          className={`min-h-11 bg-card pr-24 pl-4 ${className}`}
          {...resto}
        />
        <button
          type="button"
          onClick={() => setVisible((actual) => !actual)}
          aria-pressed={visible}
          className="absolute inset-y-0 right-1.5 my-1.5 rounded-full px-3 text-sm font-semibold text-terracotta-text hover:bg-secondary"
        >
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
    </Envoltura>
  );
}

interface CampoSeleccionProps extends SelectHTMLAttributes<HTMLSelectElement> {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  ref?: Ref<HTMLSelectElement>;
}

export function CampoSeleccion({
  etiqueta,
  error,
  ayuda,
  required,
  className = "",
  children,
  ...resto
}: CampoSeleccionProps) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={required}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={describirPor(id, error, ayuda)}
        className={`${CLASES_SELECTOR} ${className}`}
        {...resto}
      >
        {children}
      </select>
    </Envoltura>
  );
}

interface CampoCasillaProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  etiqueta: ReactNode;
  error?: string;
  ref?: Ref<HTMLInputElement>;
}

export function CampoCasilla({ etiqueta, error, ...resto }: CampoCasillaProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-1 size-5 shrink-0 accent-terracotta"
          {...resto}
        />
        <label htmlFor={id} className="text-sm">
          {etiqueta}
        </label>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

interface CampoAreaDeTextoProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** Texto de varias líneas, con la misma etiqueta, ayuda y error que los demás campos. */
export function CampoAreaDeTexto({
  etiqueta,
  error,
  ayuda,
  required,
  className = "",
  ...resto
}: CampoAreaDeTextoProps) {
  const id = useId();
  return (
    <Envoltura id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} obligatorio={required}>
      <Textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-required={required || undefined}
        aria-describedby={describirPor(id, error, ayuda)}
        className={`min-h-11 bg-card px-4 ${className}`}
        {...resto}
      />
    </Envoltura>
  );
}
