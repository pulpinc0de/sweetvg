import Link from "next/link";
import { Insignia } from "@/components/ui/Insignia";
import type { InsumoFicha } from "@/types/inventario";
import { formatearCantidad } from "./cantidades";

/** En qué recetas se usa el insumo y cuánto lleva cada escala. Se editan desde el producto. */
export function RecetasDelInsumo({
  ficha,
  puedeAbrirProductos,
}: {
  ficha: InsumoFicha;
  puedeAbrirProductos: boolean;
}) {
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-recetas-insumo">
      <h2 id="titulo-recetas-insumo" className="font-serif text-2xl">
        Se usa en estas recetas
      </h2>
      {ficha.recetas.length === 0 ? (
        <p className="text-ink-soft">Todavía no está en ninguna receta.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {ficha.recetas.map((receta) => (
            <li key={receta.producto.id} className="rounded-2xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                {/* La ficha del producto, con su receta, es del Administrador. */}
                {puedeAbrirProductos ? (
                  <Link
                    href={`/panel/productos/${receta.producto.id}`}
                    className="font-semibold text-terracotta-text hover:underline"
                  >
                    {receta.producto.nombre}
                  </Link>
                ) : (
                  <span className="font-semibold">{receta.producto.nombre}</span>
                )}
                {!receta.producto.activo && <Insignia tono="apagado">Inactivo</Insignia>}
              </div>
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {receta.escalas.map((escala) => (
                  <li key={escala.unidadesRinde}>
                    Escala de {escala.unidadesRinde} {receta.producto.unidadBase}:{" "}
                    <strong>{formatearCantidad(escala.cantidad, escala.unidad)}</strong>
                    {escala.esReferencia ? " · referencia para el costo" : ""}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {puedeAbrirProductos && ficha.recetas.length > 0 && (
        <p className="text-sm text-ink-soft">
          Para cambiar una cantidad, abrí el producto y elegí «Modificar producto».
        </p>
      )}
    </section>
  );
}
