import { CampoSeleccion } from "@/components/ui/Campo";

/** Cómo se ordena un listado de pedidos o compras. El orden lo aplica el servidor. */
export interface OrdenDeLista {
  /** Por fecha de compra o por fecha de retiro. */
  orden: "compra" | "retiro";
  /** Lo más reciente primero (lo último, arriba) o lo más antiguo primero. */
  sentido: "reciente" | "antiguo";
}

export const ORDEN_POR_DEFECTO: OrdenDeLista = { orden: "compra", sentido: "reciente" };

/** La parte de la consulta que pide ese orden al servidor (`orden=compra&sentido=reciente`). */
export function consultaDeOrden({ orden, sentido }: OrdenDeLista): string {
  return new URLSearchParams({ orden, sentido }).toString();
}

/** "Ordenar por" (fecha de compra o de retiro) y "Mostrar primero" (lo más reciente o lo más antiguo). */
export function SelectorDeOrden({
  valor,
  alCambiar,
}: {
  valor: OrdenDeLista;
  alCambiar: (orden: OrdenDeLista) => void;
}) {
  return (
    <div className="grid max-w-xl gap-4 sm:grid-cols-2">
      <CampoSeleccion
        etiqueta="Ordenar por"
        value={valor.orden}
        onChange={(evento) => alCambiar({ ...valor, orden: evento.target.value as OrdenDeLista["orden"] })}
      >
        <option value="compra">Fecha de compra</option>
        <option value="retiro">Fecha de retiro</option>
      </CampoSeleccion>
      <CampoSeleccion
        etiqueta="Mostrar primero"
        value={valor.sentido}
        onChange={(evento) => alCambiar({ ...valor, sentido: evento.target.value as OrdenDeLista["sentido"] })}
      >
        <option value="reciente">Lo más reciente</option>
        <option value="antiguo">Lo más antiguo</option>
      </CampoSeleccion>
    </div>
  );
}
