import { CampoSeleccion } from "@/components/ui/Campo";

/** Cómo se ordena un listado de pedidos o compras. El orden lo aplica el servidor. */
export type OrdenPorFecha = "compra" | "retiro";

/** "Ordenar por": fecha de compra o fecha de retiro, siempre lo más reciente primero. */
export function SelectorDeOrden({
  valor,
  alCambiar,
}: {
  valor: OrdenPorFecha;
  alCambiar: (orden: OrdenPorFecha) => void;
}) {
  return (
    <div className="max-w-xs">
      <CampoSeleccion
        etiqueta="Ordenar por"
        value={valor}
        onChange={(evento) => alCambiar(evento.target.value as OrdenPorFecha)}
      >
        <option value="compra">Fecha de compra (lo más reciente primero)</option>
        <option value="retiro">Fecha de retiro (lo más reciente primero)</option>
      </CampoSeleccion>
    </div>
  );
}
