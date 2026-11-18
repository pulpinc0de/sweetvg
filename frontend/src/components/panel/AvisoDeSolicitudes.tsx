"use client";

import Link from "next/link";
import { useResumenDeSolicitudes } from "@/hooks/useGestionSolicitudes";
import { formatearDiaYHora } from "@/lib/formatos";

/**
 * Aviso del inicio del panel: cuántas solicitudes de la tienda esperan respuesta y cuándo vence
 * la más urgente. Si no hay ninguna (o no se pudo consultar), no ocupa lugar.
 */
export function AvisoDeSolicitudes() {
  const { data } = useResumenDeSolicitudes();
  if (!data || data.cantidad === 0) return null;

  return (
    <Link
      href="/panel/solicitudes"
      className="flex flex-col gap-1 rounded-xl border border-terracotta/50 bg-blush p-5 hover:border-terracotta"
    >
      <span className="font-serif text-xl text-terracotta-text">
        {data.cantidad === 1
          ? "Tenés 1 solicitud sin responder"
          : `Tenés ${data.cantidad} solicitudes sin responder`}
      </span>
      <span className="text-sm text-ink">
        {data.proximoVencimiento &&
          `La más urgente vence el ${formatearDiaYHora(data.proximoVencimiento)}. `}
        Tocá para revisarlas.
      </span>
    </Link>
  );
}
