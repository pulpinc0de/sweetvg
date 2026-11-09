import type { ButtonHTMLAttributes } from "react";

type Variante = "primario" | "secundario" | "peligro" | "texto";

const BASE =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-terracotta text-white hover:bg-terracotta-dark",
  secundario: "border border-line-strong bg-white text-ink hover:bg-paper",
  peligro: "bg-error text-white hover:opacity-90",
  texto: "px-1 text-terracotta-text underline-offset-2 hover:underline",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  /** Mientras una acción está en curso el botón se deshabilita y lo avisa. */
  cargando?: boolean;
  anchoCompleto?: boolean;
}

export function Boton({
  variante = "primario",
  cargando = false,
  anchoCompleto = false,
  type = "button",
  disabled,
  className = "",
  children,
  ...resto
}: Props) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={`${BASE} ${VARIANTES[variante]} ${anchoCompleto ? "w-full" : ""} ${className}`}
      {...resto}
    >
      {cargando && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}
