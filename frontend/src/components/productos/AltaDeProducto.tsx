"use client";

import { useRouter } from "next/navigation";
import { FormularioProducto } from "./FormularioProducto";

/** Registrar Producto: al terminar abre la ficha del producto nuevo. */
export function AltaDeProducto() {
  const router = useRouter();
  return (
    <FormularioProducto
      alGuardar={(producto) => router.push(`/panel/productos/${producto.id}?alta=1`)}
      alCancelar={() => router.push("/panel/productos")}
    />
  );
}
