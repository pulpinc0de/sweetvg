"use client";

import { useQuery } from "@tanstack/react-query";
import { useConEspera } from "@/hooks/useConEspera";
import { api } from "@/lib/api";

/** Lo que hace falta de cada piso para revisar si la torta se puede apilar así. */
export interface PisoParaRevisar {
  forma: string;
  formaPersonalizada?: string;
  pesoKg: number | null;
}

interface RevisionDeArmado {
  errores: Record<string, string[]>;
}

const SIN_ERRORES: Record<string, string[]> = {};

/**
 * Mientras se eligen los pisos, el servidor avisa si alguno no se puede apilar así (por ejemplo,
 * si pesa más que el de abajo), sin esperar a que se envíe el pedido. Con un solo piso no hay
 * nada que revisar.
 */
export function useRevisionDeArmado(
  ruta: "solicitudes" | "pedidos-presenciales",
  pisos: PisoParaRevisar[],
): Record<string, string[]> {
  const consultado = useConEspera(pisos);
  const consulta = useQuery({
    queryKey: [ruta, "revisar-armado", consultado] as const,
    queryFn: ({ signal }) =>
      api<RevisionDeArmado>(`${ruta}/revisar-armado`, {
        metodo: "POST",
        cuerpo: { pisos: consultado },
        signal,
      }),
    enabled: consultado.length > 1,
    retry: false,
    staleTime: 60_000,
  });
  // Solo vale lo revisado para los pisos que se ven ahora.
  const vigente = consultado === pisos && consultado.length > 1 && consulta.isSuccess;
  return vigente ? consulta.data.errores : SIN_ERRORES;
}
