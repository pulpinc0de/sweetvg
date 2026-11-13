"use client";

import { useRouter } from "next/navigation";
import { FormularioInsumo } from "./FormularioInsumo";

/** El alta desde la pantalla de insumos: al terminar abre la ficha del insumo nuevo. */
export function AltaDeInsumo() {
  const router = useRouter();
  return (
    <FormularioInsumo
      alGuardar={(ficha) => router.push(`/panel/insumos/${ficha.id}?alta=1`)}
      alCancelar={() => router.push("/panel/insumos")}
    />
  );
}
