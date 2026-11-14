"use client";

import { useState } from "react";
import { BuscadorDeClientes } from "@/components/clientes/ListadoClientes";
import { Boton } from "@/components/ui/Boton";
import type { ClienteResumen } from "@/types/clientes";

/** Piezas que comparten las pantallas de reportes. */

export const ENLACE_DESCARGA =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-line-strong bg-white px-4 py-2 font-semibold hover:bg-paper";

export function Indicador({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-paper p-5">
      <dt className="text-sm text-ink-soft">{etiqueta}</dt>
      <dd className="font-serif text-2xl">{valor}</dd>
    </div>
  );
}

/** Elegir un cliente para filtrar (o volver a "Todos"). */
export function FiltroDeCliente({
  cliente,
  alCambiar,
}: {
  cliente: ClienteResumen | null;
  alCambiar: (cliente: ClienteResumen | null) => void;
}) {
  const [buscando, setBuscando] = useState(false);
  if (buscando) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-paper p-4">
        <BuscadorDeClientes
          alElegir={(elegido) => {
            setBuscando(false);
            alCambiar(elegido);
          }}
        />
        <div>
          <Boton variante="texto" onClick={() => setBuscando(false)}>
            Cancelar
          </Boton>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink-soft">Cliente:</span>
      <span className="font-semibold">{cliente ? `${cliente.nombre} ${cliente.apellido}` : "Todos"}</span>
      {cliente && (
        <Boton variante="texto" onClick={() => alCambiar(null)}>
          Quitar
        </Boton>
      )}
      <Boton variante="texto" onClick={() => setBuscando(true)}>
        {cliente ? "Cambiar" : "Elegir un cliente"}
      </Boton>
    </div>
  );
}
