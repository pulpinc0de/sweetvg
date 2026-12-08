import type { ButtonHTMLAttributes } from "react";
import { Button } from "@/components/primitivos/button";
import { cn } from "@/lib/utils";

type Variante = "primario" | "secundario" | "peligro" | "texto" | "discreto";

// Cada variante propia se apoya en una variante del botón de shadcn y le ajusta los colores.
const BASE = "min-h-11 h-auto gap-2 px-5 py-2 text-sm font-semibold";

const VARIANTES: Record<Variante, { variante: "default" | "outline" | "link" | "ghost"; clases: string }> = {
  primario: { variante: "default", clases: "hover:bg-terracotta-dark" },
  secundario: { variante: "outline", clases: "bg-card hover:bg-secondary" },
  // Fondo sólido y oscuro, en el tono de la terracota, para que el texto blanco se lea bien.
  peligro: { variante: "default", clases: "bg-terracotta-dark text-white hover:bg-terracotta-text" },
  texto: { variante: "link", clases: "px-1 text-terracotta-text" },
  discreto: { variante: "ghost", clases: "text-ink hover:bg-card/70" },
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
    <Button
      type={type}
      variant={VARIANTES[variante].variante}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={cn(BASE, VARIANTES[variante].clases, cargando && "disabled:opacity-90", anchoCompleto && "w-full", className)}
      {...resto}
    >
      {cargando && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </Button>
  );
}
