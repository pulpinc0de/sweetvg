"use client";

import type { ReactNode } from "react";
import { Boton } from "./Boton";
import { Dialogo } from "./Dialogo";

interface Props {
  abierto: boolean;
  /** La pregunta: "¿Guardar el insumo?". */
  titulo: string;
  /** El resumen de lo que se va a guardar. */
  children?: ReactNode;
  textoConfirmar: string;
  /** Mientras se guarda, el diálogo no se cierra y los botones se deshabilitan. */
  cargando?: boolean;
  peligro?: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
}

/**
 * Confirmación antes de guardar: muestra qué se va a guardar y deja volver sin cambiar nada.
 * Si el servidor rechaza los datos, quien la usa la cierra y muestra los errores junto a cada campo.
 */
export function ConfirmarAccion({
  abierto,
  titulo,
  children,
  textoConfirmar,
  cargando = false,
  peligro = false,
  alConfirmar,
  alCancelar,
}: Props) {
  return (
    <Dialogo abierto={abierto} titulo={titulo} alCerrar={alCancelar} bloqueado={cargando}>
      {children}
      <div className="flex flex-wrap justify-end gap-3">
        <Boton variante="secundario" onClick={alCancelar} disabled={cargando}>
          Volver
        </Boton>
        <Boton variante={peligro ? "peligro" : "primario"} cargando={cargando} onClick={alConfirmar}>
          {textoConfirmar}
        </Boton>
      </div>
    </Dialogo>
  );
}

const VACIO = "—";
const textoDe = (valor: ReactNode): ReactNode =>
  valor === "" || valor === null || valor === undefined ? VACIO : valor;

/** Los datos que se van a registrar, como etiqueta y valor. */
export function ResumenDeDatos({ filas }: { filas: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-paper p-4 text-sm">
      {filas.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="contents">
          <dt className="font-semibold">{etiqueta}</dt>
          <dd className="min-w-0 break-words">{textoDe(valor)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Solo los datos que cambian, con el valor anterior tachado y el nuevo al lado. */
export function ResumenDeCambios({ filas }: { filas: [string, string, string][] }) {
  const cambiadas = filas.filter(([, antes, despues]) => antes !== despues);
  if (cambiadas.length === 0) {
    return <p className="rounded-lg bg-paper p-4 text-sm">No cambiaste ningún dato.</p>;
  }
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-paper p-4 text-sm">
      {cambiadas.map(([etiqueta, antes, despues]) => (
        <div key={etiqueta} className="contents">
          <dt className="font-semibold">{etiqueta}</dt>
          <dd className="min-w-0 break-words">
            <span className="text-ink-soft line-through">{textoDe(antes)}</span>
            {" → "}
            <span>{textoDe(despues)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
