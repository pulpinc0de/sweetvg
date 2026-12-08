"use client";

import { formatearPrecio } from "@/lib/formatos";
import type { OpcionesDeSolicitud } from "@/types/solicitudes";

interface Props {
  productos: OpcionesDeSolicitud["mesaDulce"];
  /** Cuántas unidades pidió de cada producto (por su identificador). */
  cantidades: Record<string, number>;
  /** De a cuántas unidades se pide (lo define el servidor). */
  multiplo: number;
  deshabilitado: boolean;
  error?: string;
  alCambiar: (productoId: string, cantidad: number) => void;
}

const BOTON_CANTIDAD =
  "inline-flex size-11 items-center justify-center rounded-full border border-input bg-card text-xl font-semibold hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50";

/** Los productos de mesa dulce: precio por docena y cantidades de a 6 unidades. El servidor valida y calcula todo. */
export function SeccionMesaDulce({
  productos,
  cantidades,
  multiplo,
  deshabilitado,
  error,
  alCambiar,
}: Props) {
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {productos.map((producto) => {
          const cantidad = cantidades[producto.productoId] ?? 0;
          return (
            <li
              key={producto.productoId}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">{producto.nombre}</span>
                {producto.descripcion && (
                  <span className="text-sm text-ink-soft">{producto.descripcion}</span>
                )}
                <span className="text-sm text-ink-soft">
                  {formatearPrecio(producto.precioDocena)} la docena ·{" "}
                  {formatearPrecio(producto.precioUnidad)} la unidad
                </span>
              </div>
              <div
                role="group"
                aria-label={`Cantidad de ${producto.nombre}`}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  className={BOTON_CANTIDAD}
                  aria-label={`Quitar ${multiplo} unidades de ${producto.nombre}`}
                  disabled={deshabilitado || cantidad === 0}
                  onClick={() => alCambiar(producto.productoId, Math.max(0, cantidad - multiplo))}
                >
                  −
                </button>
                <output
                  aria-live="polite"
                  className="min-w-16 text-center font-semibold"
                  aria-label={`Unidades de ${producto.nombre}`}
                >
                  {cantidad} u.
                </output>
                <button
                  type="button"
                  className={BOTON_CANTIDAD}
                  aria-label={`Agregar ${multiplo} unidades de ${producto.nombre}`}
                  disabled={deshabilitado}
                  onClick={() => alCambiar(producto.productoId, cantidad + multiplo)}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
