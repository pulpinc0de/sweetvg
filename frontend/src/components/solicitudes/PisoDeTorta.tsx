"use client";

import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import type { OpcionDeLista } from "@/types/solicitudes";
import { SelectorDeForma } from "./SelectorDeForma";

/** Lo que el cliente va completando de cada piso. El peso se guarda como texto mientras escribe. */
export interface BorradorDePiso {
  forma: string;
  formaPersonalizada: string;
  pesoKg: string;
  sabor: string;
  saborPersonalizado: string;
  relleno: string;
  rellenoPersonalizado: string;
}

export const PISO_VACIO: BorradorDePiso = {
  forma: "",
  formaPersonalizada: "",
  pesoKg: "",
  sabor: "",
  saborPersonalizado: "",
  relleno: "",
  rellenoPersonalizado: "",
};

interface Props {
  numero: number;
  /** Cuántos pisos tiene la torta, para indicar cuál es la base y cuál el de arriba. */
  totalPisos: number;
  piso: BorradorDePiso;
  formas: OpcionDeLista[];
  /** Los pesos que se pueden elegir, en kilos (los define el servidor). */
  pesos: number[];
  sabores: OpcionDeLista[];
  rellenos: OpcionDeLista[];
  /** Las porciones que calculó el servidor para este piso, si ya hay una estimación. */
  porciones?: number;
  /** Errores del servidor de este piso, por campo (`forma`, `pesoKg`…). */
  errores: Record<string, string>;
  puedeQuitar: boolean;
  deshabilitado: boolean;
  alCambiar: (cambios: Partial<BorradorDePiso>) => void;
  alQuitar: () => void;
}

/** Dónde va el piso en la torta: el 1 es la base y el último, el de arriba. */
function posicionDelPiso(numero: number, totalPisos: number): string {
  if (totalPisos === 1) return "";
  if (numero === 1) return " (base)";
  if (numero === totalPisos) return " (arriba)";
  return "";
}

/** Un piso de la torta: forma, peso, sabor y relleno. "Otro" pide describirlo con palabras. */
export function PisoDeTorta({
  numero,
  totalPisos,
  piso,
  formas,
  pesos,
  sabores,
  rellenos,
  porciones,
  errores,
  puedeQuitar,
  deshabilitado,
  alCambiar,
  alQuitar,
}: Props) {
  const esOtra = (valor: string) => valor === "Otra" || valor === "Otro";

  return (
    <fieldset
      className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4"
      disabled={deshabilitado}
    >
      <legend className="px-1 font-serif text-xl">
        Piso {numero}
        {posicionDelPiso(numero, totalPisos)}
      </legend>

      <SelectorDeForma
        etiqueta={`Forma del piso ${numero}`}
        formas={formas}
        valor={piso.forma}
        error={errores.forma}
        alElegir={(forma) => alCambiar({ forma })}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {esOtra(piso.forma) && (
          <CampoTexto
            etiqueta="¿Qué forma querés?"
            required
            value={piso.formaPersonalizada}
            error={errores.formaPersonalizada}
            maxLength={60}
            onChange={(e) => alCambiar({ formaPersonalizada: e.target.value })}
          />
        )}
        <CampoSeleccion
          etiqueta={`Peso del piso ${numero}`}
          required
          value={piso.pesoKg}
          error={errores.pesoKg}
          onChange={(e) => alCambiar({ pesoKg: e.target.value })}
        >
          <option value="">Elegí el peso</option>
          {pesos.map((peso) => (
            <option key={peso} value={String(peso)}>
              {`${String(peso).replace(".", ",")} kg`}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta={`Sabor del bizcochuelo del piso ${numero}`}
          required
          value={piso.sabor}
          error={errores.sabor}
          onChange={(e) => alCambiar({ sabor: e.target.value })}
        >
          <option value="">Elegí un sabor</option>
          {sabores.map((sabor) => (
            <option key={sabor.valor} value={sabor.valor}>
              {sabor.etiqueta}
            </option>
          ))}
        </CampoSeleccion>
        {esOtra(piso.sabor) && (
          <CampoTexto
            etiqueta="¿Qué sabor querés?"
            required
            value={piso.saborPersonalizado}
            error={errores.saborPersonalizado}
            maxLength={80}
            onChange={(e) => alCambiar({ saborPersonalizado: e.target.value })}
          />
        )}
        <CampoSeleccion
          etiqueta={`Relleno del piso ${numero}`}
          required
          value={piso.relleno}
          error={errores.relleno}
          onChange={(e) => alCambiar({ relleno: e.target.value })}
        >
          <option value="">Elegí un relleno</option>
          {rellenos.map((relleno) => (
            <option key={relleno.valor} value={relleno.valor}>
              {relleno.etiqueta}
            </option>
          ))}
        </CampoSeleccion>
        {esOtra(piso.relleno) && (
          <CampoTexto
            etiqueta="¿Qué relleno querés?"
            required
            ayuda="Es solo una aclaración: no cambia el precio estimado."
            value={piso.rellenoPersonalizado}
            error={errores.rellenoPersonalizado}
            maxLength={80}
            onChange={(e) => alCambiar({ rellenoPersonalizado: e.target.value })}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-soft">
          {porciones === undefined ? "Porciones estimadas: —" : `Porciones estimadas: ${porciones}`}
        </p>
        {puedeQuitar && (
          <Boton variante="texto" onClick={alQuitar}>
            Quitar piso {numero}
          </Boton>
        )}
      </div>
    </fieldset>
  );
}
