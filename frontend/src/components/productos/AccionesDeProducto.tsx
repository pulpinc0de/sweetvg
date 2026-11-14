"use client";

import { useState } from "react";
import { Alerta } from "@/components/ui/Alerta";
import { Boton } from "@/components/ui/Boton";
import { Dialogo } from "@/components/ui/Dialogo";
import { useDesactivarProducto, useReactivarProducto } from "@/hooks/useProductos";
import { comoErrorDeApi } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formatos";
import type { ProductoFicha } from "@/types/productos";

/** Desactivar y Reactivar Producto, siempre con confirmación. */
export function AccionesDeProducto({
  ficha,
  alModificar,
  alTerminar,
}: {
  ficha: ProductoFicha;
  alModificar: () => void;
  alTerminar: (mensaje: string) => void;
}) {
  const [abierta, setAbierta] = useState<"desactivar" | "reactivar" | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const desactivar = useDesactivarProducto(ficha.id);
  const reactivar = useReactivarProducto(ficha.id);
  const ocupado = desactivar.isPending || reactivar.isPending;
  const { modificar, desactivar: noSeDesactiva, reactivar: noSeReactiva } = ficha.restricciones;

  function cerrar() {
    setAbierta(null);
    setErrores([]);
  }

  const opciones = (mensaje: string) => ({
    onError: (error: unknown) => setErrores(comoErrorDeApi(error).mensajes),
    onSuccess: () => {
      cerrar();
      alTerminar(mensaje);
    },
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <Boton variante="secundario" disabled={Boolean(modificar)} onClick={alModificar}>
          Modificar producto
        </Boton>
        {ficha.activo ? (
          <Boton
            variante="peligro"
            disabled={Boolean(noSeDesactiva)}
            onClick={() => setAbierta("desactivar")}
          >
            Desactivar de la venta
          </Boton>
        ) : (
          <Boton disabled={Boolean(noSeReactiva)} onClick={() => setAbierta("reactivar")}>
            Reactivar producto
          </Boton>
        )}
      </div>
      {/* El servidor explica por qué una acción no está disponible. */}
      {ficha.activo && noSeDesactiva && <p className="max-w-xl text-sm text-ink-soft">{noSeDesactiva}</p>}
      {!ficha.activo && noSeReactiva && <p className="max-w-xl text-sm text-ink-soft">{noSeReactiva}</p>}

      <Dialogo
        abierto={abierta === "desactivar"}
        titulo={`¿Desactivar ${ficha.nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>
          Deja de verse en el punto de venta y en la tienda online. Su receta, sus precios y su historial se
          conservan, y podés reactivarlo más adelante.
        </p>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            variante="peligro"
            cargando={desactivar.isPending}
            onClick={() => desactivar.mutate(undefined, opciones("El producto se desactivó."))}
          >
            Confirmar desactivación
          </Boton>
        </div>
      </Dialogo>

      <Dialogo
        abierto={abierta === "reactivar"}
        titulo={`¿Reactivar ${ficha.nombre}?`}
        alCerrar={cerrar}
        bloqueado={ocupado}
      >
        <p>Vuelve a la venta con su stock y sus precios actuales. Así queda con los costos de hoy:</p>
        <ul className="flex flex-col gap-1 text-sm">
          {ficha.costos.presentaciones.map((p) => (
            <li key={p.nombre}>
              <span className="font-semibold">{p.nombre}</span>: precio{" "}
              {p.precioVenta === null ? "—" : formatearPrecio(p.precioVenta)}
              {" · "}costo {p.costo === null ? "—" : formatearPrecio(p.costo)}
              {" · "}margen {p.margenReal === null ? "—" : `${p.margenReal.toLocaleString("es-AR")} %`}
            </li>
          ))}
        </ul>
        <Alerta tono="error" mensajes={errores} />
        <div className="flex flex-wrap justify-end gap-3">
          <Boton variante="secundario" onClick={cerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton
            cargando={reactivar.isPending}
            onClick={() => reactivar.mutate(undefined, opciones("El producto se reactivó."))}
          >
            Confirmar reactivación
          </Boton>
        </div>
      </Dialogo>
    </div>
  );
}
