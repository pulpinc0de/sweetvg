"use client";

import { useRouter } from "next/navigation";
import { FormularioProveedor } from "./FormularioProveedor";

/** El alta desde la pantalla de proveedores: al terminar abre la ficha del proveedor nuevo. */
export function AltaDeProveedor() {
  const router = useRouter();
  return (
    <FormularioProveedor
      alGuardar={(ficha) => router.push(`/panel/proveedores/${ficha.id}?alta=1`)}
      alCancelar={() => router.push("/panel/proveedores")}
    />
  );
}
