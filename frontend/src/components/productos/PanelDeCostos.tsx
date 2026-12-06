import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Insignia } from "@/components/ui/Insignia";
import { formatearPrecio } from "@/lib/formatos";
import type { CostosCalculados } from "@/types/productos";

const precio = (valor: number | null) => (valor === null ? "—" : formatearPrecio(valor));
const porcentaje = (valor: number | null) =>
  valor === null ? "—" : `${valor.toLocaleString("es-AR", { maximumFractionDigits: 2 })} %`;

/**
 * Los costos que calculó el servidor: el desglose de la escala de referencia y, por presentación,
 * su costo, el precio base (costo más margen) y el margen real con el precio cargado.
 */
export function PanelDeCostos({
  costos,
  calculando = false,
  valorHora,
  alUsarPrecioBase,
}: {
  costos: CostosCalculados | null;
  calculando?: boolean;
  valorHora?: number;
  /** Si se indica, cada presentación ofrece usar su precio base como precio de venta. */
  alUsarPrecioBase?: (indice: number, precioBase: number) => void;
}) {
  return (
    <section
      aria-labelledby="titulo-costos"
      aria-busy={calculando}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-muted p-5"
    >
      <h2 id="titulo-costos" className="font-serif text-xl">
        Costos {calculando && <span className="text-sm font-normal text-ink-soft">(calculando…)</span>}
      </h2>
      {!costos ? (
        <p className="text-sm text-ink-soft">
          Completá una presentación y la escala de referencia (o los productos de la caja) para ver los
          costos.
        </p>
      ) : (
        <>
          <Alerta tono="error" mensajes={costos.faltantes} />
          {costos.costo && (
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
              {costos.costo.componentes > 0 && (
                <>
                  <dt>Productos que la componen</dt>
                  <dd className="text-right">{formatearPrecio(costos.costo.componentes)}</dd>
                </>
              )}
              <dt>Ingredientes</dt>
              <dd className="text-right">{formatearPrecio(costos.costo.ingredientes)}</dd>
              <dt>Mano de obra{valorHora !== undefined ? ` (${formatearPrecio(valorHora)}/h)` : ""}</dt>
              <dd className="text-right">{formatearPrecio(costos.costo.manoDeObra)}</dd>
              <dt>Indirectos</dt>
              <dd className="text-right">{formatearPrecio(costos.costo.indirectos)}</dd>
              <dt className="font-semibold">Costo total ({costos.costo.unidadesRinde} unid.)</dt>
              <dd className="text-right font-semibold">{formatearPrecio(costos.costo.total)}</dd>
              <dt>Por unidad base</dt>
              <dd className="text-right">{formatearPrecio(costos.costo.porUnidadBase)}</dd>
            </dl>
          )}
          <ul className="flex flex-col gap-3">
            {costos.presentaciones.map((p, i) => (
              <li key={`${p.nombre}-${i}`} className="flex flex-col gap-1 border-t border-border pt-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{p.nombre || `Presentación ${i + 1}`}</span>
                  {p.debajoDelCosto && <Insignia tono="peligro">Debajo del costo</Insignia>}
                </div>
                <span>Costo: {precio(p.costo)}</span>
                <span>Precio base (costo + margen): {precio(p.precioBase)}</span>
                <span>
                  Precio de venta: {precio(p.precioVenta)} · Margen real: {porcentaje(p.margenReal)}
                </span>
                {alUsarPrecioBase && p.precioBase !== null && p.precioBase !== p.precioVenta && (
                  <div>
                    <Boton variante="secundario" onClick={() => alUsarPrecioBase(i, p.precioBase!)}>
                      Usar el precio base
                    </Boton>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Alerta tono="info" mensajes={costos.advertencias} />
        </>
      )}
    </section>
  );
}
