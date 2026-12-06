"use client";

import { CampoTexto } from "@/components/ui/Campo";
import type { OpcionDeLista } from "@/types/solicitudes";
import { SelectorDeForma } from "./SelectorDeForma";

/** La forma se elige una vez para toda la torta; cada piso la guarda igual. */
export interface FormaElegida {
  forma: string;
  formaPersonalizada: string;
}

/**
 * Los errores de forma que devolvió el servidor para cualquier piso (`pisos.N.forma`), para
 * mostrarlos junto al único selector de forma.
 */
export function erroresDeLaForma(errores?: Record<string, string[]>): Partial<FormaElegida> {
  const primero = (campo: keyof FormaElegida) =>
    Object.entries(errores ?? {}).find(([clave]) => new RegExp(`^pisos\\.\\d+\\.${campo}$`).test(clave))?.[1][0];
  return { forma: primero("forma"), formaPersonalizada: primero("formaPersonalizada") };
}

interface Props {
  formas: OpcionDeLista[];
  valor: FormaElegida;
  errores: Partial<FormaElegida>;
  deshabilitado: boolean;
  alCambiar: (cambios: Partial<FormaElegida>) => void;
}

export function FormaDeLaTorta({ formas, valor, errores, deshabilitado, alCambiar }: Props) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
      <SelectorDeForma
        etiqueta="Forma de la torta"
        formas={formas}
        valor={valor.forma}
        error={errores.forma}
        deshabilitado={deshabilitado}
        alElegir={(forma) => alCambiar({ forma })}
      />
      <p className="text-sm text-ink-soft">Todos los pisos llevan la misma forma.</p>
      {(valor.forma === "Otra" || valor.forma === "Otro") && (
        <CampoTexto
          etiqueta="¿Qué forma querés?"
          required
          value={valor.formaPersonalizada}
          error={errores.formaPersonalizada}
          maxLength={60}
          disabled={deshabilitado}
          onChange={(e) => alCambiar({ formaPersonalizada: e.target.value })}
        />
      )}
    </div>
  );
}
