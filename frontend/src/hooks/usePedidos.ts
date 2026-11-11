"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  DetalleDePedidoNegocio,
  FiltrosDeAgenda,
  FiltrosDeBusqueda,
  PedidoDeAgenda,
  PedidoEncontrado,
} from "@/types/pedidos";

export const PEDIDOS_POR_PAGINA = 15;

/** Solo los filtros completados: un filtro vacío no se manda. */
function armarConsulta(valores: Record<string, string | number>): string {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(valores)) {
    const texto = String(valor).trim();
    if (texto) parametros.set(clave, texto);
  }
  return parametros.toString();
}

/** "Buscar Pedido": activos e históricos, paginados por el servidor. */
export function useBuscarPedidos(filtros: FiltrosDeBusqueda) {
  return useQuery({
    queryKey: ["pedidos", "busqueda", filtros] as const,
    queryFn: ({ signal }) =>
      api<Pagina<PedidoEncontrado>>(
        `pedidos?${armarConsulta({ ...filtros, limite: PEDIDOS_POR_PAGINA })}`,
        { signal },
      ),
    // Al cambiar de página o de filtro se sigue viendo lo anterior hasta que llega lo nuevo.
    placeholderData: keepPreviousData,
  });
}

/** La Agenda de Pedidos: los que están en curso, en el orden que decide el servidor. */
export function useAgendaDePedidos(filtros: FiltrosDeAgenda) {
  const consulta = armarConsulta({ ...filtros });
  return useQuery({
    queryKey: ["pedidos", "agenda", filtros] as const,
    queryFn: ({ signal }) =>
      api<PedidoDeAgenda[]>(`pedidos/agenda${consulta ? `?${consulta}` : ""}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useDetalleDePedido(id: string) {
  return useQuery({
    queryKey: ["pedidos", "detalle", id] as const,
    queryFn: ({ signal }) => api<DetalleDePedidoNegocio>(`pedidos/${id}`, { signal }),
  });
}
