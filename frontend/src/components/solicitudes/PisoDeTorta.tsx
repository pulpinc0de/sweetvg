"use client";

import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion, CampoTexto } from "@/components/ui/Campo";
import type { OpcionDeLista } from "@/types/solicitudes";

/** Lo que el cliente va completando de cada piso. El peso se guarda como texto mientras escribe. */
export interface BorradorDePiso {
  forma: string;
  formaPersonalizada: string;
  tamano: string;
  pesoKg: string;
  sabor: string;
  saborPersonalizado: string;
  relleno: string;
  rellenoPersonalizado: string;
}

export const PISO_VACIO: BorradorDePiso = {
  forma: "",
  formaPersonalizada: "",
  tamano: "",
  pesoKg: "",
  sabor: "",
  saborPersonalizado: "",
  relleno: "",
  rellenoPersonalizado: "",
};

interface Props {
  numero: number;
  piso: BorradorDePiso;
  formas: OpcionDeLista[];
  tamanos: OpcionDeLista[];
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

/** Un piso de la torta: forma, tamaño, peso, sabor y relleno. "Otro" pide describirlo con palabras. */
export function PisoDeTorta({
  numero,
  piso,
  formas,
  tamanos,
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
      <legend className="px-1 font-serif text-xl">Piso {numero}</legend>

      <div className="grid gap-4 sm:grid-cols-2">
        <CampoSeleccion
          etiqueta="Forma"
          required
          value={piso.forma}
          error={errores.forma}
          onChange={(e) => alCambiar({ forma: e.target.value })}
        >
          <option value="">Elegí una forma</option>
          {formas.map((forma) => (
            <option key={forma.valor} value={forma.valor}>
              {forma.etiqueta}
            </option>
          ))}
        </CampoSeleccion>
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
          etiqueta="Tamaño"
          required
          value={piso.tamano}
          error={errores.tamano}
          onChange={(e) => alCambiar({ tamano: e.target.value })}
        >
          <option value="">Elegí un tamaño</option>
          {tamanos.map((tamano) => (
            <option key={tamano.valor} value={tamano.valor}>
              {tamano.etiqueta}
            </option>
          ))}
        </CampoSeleccion>
        <CampoSeleccion
          etiqueta="Peso estimado"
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
          etiqueta="Sabor de la masa"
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
          etiqueta="Relleno"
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
