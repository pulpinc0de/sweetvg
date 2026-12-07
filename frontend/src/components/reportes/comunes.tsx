"use client";

import { useState } from "react";
import { BuscadorDeClientes } from "@/components/clientes/ListadoClientes";
import { Boton } from "@/components/ui/Boton";
import { CampoSeleccion } from "@/components/ui/Campo";
import { useCategoriasDeReporte } from "@/hooks/useReportes";
import type { ClienteResumen } from "@/types/clientes";

/** Piezas que comparten las pantallas de reportes. */

export const ENLACE_DESCARGA =
  "inline-flex min-h-11 items-center justify-center rounded-4xl border border-input bg-card px-5 py-2 text-sm font-semibold hover:bg-secondary";

export function Indicador({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-border bg-muted p-5">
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
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-muted p-4">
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

/** El mes en curso, para completar los campos de fecha (el servidor usa lo mismo si llegan vacíos). */
export function mesEnCurso(): { desde: string; hasta: string } {
  const hoy = new Date();
  const dos = (n: number) => String(n).padStart(2, "0");
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const mes = `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}`;
  return { desde: `${mes}-01`, hasta: `${mes}-${dos(ultimo)}` };
}

/** Elegir una categoría para filtrar (o "Todas"). */
export function FiltroDeCategoria({
  valor,
  error,
  alCambiar,
}: {
  valor: string;
  error?: string;
  alCambiar: (categoriaId: string) => void;
}) {
  const categorias = useCategoriasDeReporte();
  return (
    <CampoSeleccion
      etiqueta="Categoría"
      value={valor}
      error={error}
      disabled={!categorias.data}
      onChange={(e) => alCambiar(e.target.value)}
    >
      <option value="">Todas</option>
      {categorias.data?.map((categoria) => (
        <option key={categoria.id} value={categoria.id}>
          {categoria.nombre}
        </option>
      ))}
    </CampoSeleccion>
  );
}
