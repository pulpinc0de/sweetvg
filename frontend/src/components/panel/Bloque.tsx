import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** El aspecto común de las piezas de la grilla del inicio: esquinas apenas redondeadas y sombra suave. */
export const BLOQUE =
  "rounded-md border border-border bg-card shadow-sm transition-[translate,box-shadow,border-color] duration-300 hover:shadow-md motion-safe:hover:-translate-y-0.5";

/** Cada pieza entra un poco después que la anterior (se apaga con "reducir movimiento"). */
export const entrada = (orden: number) => ({ "--retraso": `${orden * 0.08}s` }) as CSSProperties;

/** Una pieza grande de la grilla, con su título. */
export function Bloque({
  id,
  titulo,
  detalle,
  accion,
  orden,
  className,
  children,
}: {
  id: string;
  titulo: string;
  detalle?: string;
  accion?: ReactNode;
  orden: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      style={entrada(orden)}
      className={cn(BLOQUE, "aparece flex min-w-0 flex-col gap-4 p-5", className)}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id={id} className="font-serif text-xl">
            {titulo}
          </h2>
          {detalle && <p className="text-sm text-ink-soft">{detalle}</p>}
        </div>
        {accion}
      </header>
      {children}
    </section>
  );
}
