import type { CanalVenta, EstadoVenta } from "@/types/punto-venta";

type Tono = "ok" | "apagado" | "aviso";

/** Cómo se muestra cada estado de una venta: las del mostrador y las compras de la tienda online. */
export const ESTADOS_DE_VENTA: Record<EstadoVenta, { etiqueta: string; tono: Tono }> = {
  Activa: { etiqueta: "Activa", tono: "ok" },
  Anulada: { etiqueta: "Anulada", tono: "apagado" },
  PagadoPendienteDeRetiro: { etiqueta: "Pagada, por retirar", tono: "aviso" },
  Retirada: { etiqueta: "Retirada", tono: "ok" },
};

export const CANALES_DE_VENTA: Record<CanalVenta, string> = {
  Presencial: "Mostrador",
  Online: "Tienda online",
};
