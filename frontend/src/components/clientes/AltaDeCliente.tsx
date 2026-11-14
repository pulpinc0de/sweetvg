"use client";

import { useRouter } from "next/navigation";
import { FormularioCliente } from "./FormularioCliente";

/** El alta desde la pantalla de clientes: al terminar abre la ficha del cliente nuevo. */
export function AltaDeCliente() {
  const router = useRouter();
  return (
    <FormularioCliente
      alGuardar={(ficha) => router.push(`/panel/clientes/${ficha.id}?alta=1`)}
      alElegirExistente={(ficha) => router.push(`/panel/clientes/${ficha.id}`)}
      alCancelar={() => router.push("/panel/clientes")}
    />
  );
}
