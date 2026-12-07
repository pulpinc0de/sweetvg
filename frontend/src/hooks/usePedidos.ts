"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  AgendaDelInicio,
  AgendaDeProduccion,
  CambiosDePedido,
  DetalleDePedidoNegocio,
  EstadoPedido,
  FiltrosDeAgenda,
  FiltrosDeBusqueda,
  PedidoCanceladoPorCliente,
  PedidoConAvisoDeInsumos,
  PedidoDeAgenda,
  PedidoEncontrado,
  ResumenDelInicio,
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

/** Los números del inicio del panel: pedidos en curso y cómo viene la producción. */
export function useResumenDelInicio() {
  return useQuery({
    queryKey: ["pedidos", "resumen-inicio"] as const,
    queryFn: ({ signal }) => api<ResumenDelInicio>("pedidos/resumen-inicio", { signal }),
  });
}

/** Los retiros de los próximos días y la carga de las semanas que vienen. */
export function useAgendaDelInicio() {
  return useQuery({
    queryKey: ["pedidos", "agenda-inicio"] as const,
    queryFn: ({ signal }) => api<AgendaDelInicio>("pedidos/agenda-inicio", { signal }),
    refetchInterval: 60_000,
  });
}

/** Los pedidos que cancelaron los clientes en los últimos días (el servidor decide cuáles). */
export function useCanceladosPorClientes() {
  return useQuery({
    queryKey: ["pedidos", "cancelados-por-clientes"],
    queryFn: ({ signal }) => api<PedidoCanceladoPorCliente[]>("pedidos/cancelados-por-clientes", { signal }),
    refetchInterval: 60_000,
  });
}

/** Los pedidos en curso con insumos faltantes o que vencen antes del retiro, para el inicio del panel. */
export function usePedidosConAvisosDeInsumos() {
  return useQuery({
    queryKey: ["pedidos", "avisos-de-insumos"],
    queryFn: ({ signal }) => api<PedidoConAvisoDeInsumos[]>("pedidos/avisos-de-insumos", { signal }),
    refetchInterval: 60_000,
  });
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

/** Después de un cambio, el detalle queda con lo que respondió el servidor y se recargan las listas. */
function useAlCambiarPedido() {
  const clienteDeConsultas = useQueryClient();
  return (detalle: DetalleDePedidoNegocio) => {
    clienteDeConsultas.setQueryData(["pedidos", "detalle", detalle.id], detalle);
    void clienteDeConsultas.invalidateQueries({
      queryKey: ["pedidos"],
      predicate: (consulta) => consulta.queryKey[1] !== "detalle",
    });
  };
}

/** Modificar Pedido: lo que se puede cambiar según el estado lo decide el servidor. */
export function useModificarPedido(id: string) {
  const alCambiar = useAlCambiarPedido();
  return useMutation({
    mutationFn: (cambios: CambiosDePedido) =>
      api<DetalleDePedidoNegocio>(`pedidos/${id}`, { metodo: "PATCH", cuerpo: cambios }),
    onSuccess: alCambiar,
  });
}

/** Cancelar Pedido Presencial: la cancelación que hace el negocio, con su motivo. */
export function useCancelarPedidoNegocio(id: string) {
  const alCambiar = useAlCambiarPedido();
  return useMutation({
    mutationFn: (datos: { estadoVisto: EstadoPedido; motivo: string }) =>
      api<DetalleDePedidoNegocio>(`pedidos/${id}/cancelar`, { metodo: "POST", cuerpo: datos }),
    onSuccess: alCambiar,
  });
}

/** Consultar Agenda de Producción: las órdenes en curso, la carga de cada semana y los días sin atención. */
export function useAgendaDeProduccion() {
  return useQuery({
    queryKey: ["pedidos", "agenda-produccion"] as const,
    queryFn: ({ signal }) => api<AgendaDeProduccion>("pedidos/agenda-produccion", { signal }),
  });
}

/** Gestionar Estado de Producción: un paso por vez, sobre el estado que se ve en pantalla. */
export function useAvanzarPedido(id: string) {
  const alCambiar = useAlCambiarPedido();
  return useMutation({
    mutationFn: (estadoVisto: EstadoPedido) =>
      api<DetalleDePedidoNegocio>(`pedidos/${id}/avanzar`, { metodo: "POST", cuerpo: { estadoVisto } }),
    onSuccess: alCambiar,
  });
}

/** El Administrador suma o resta días al tiempo estimado de una orden que no empezó. */
export function useAjustarOrden(ordenId: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (ajusteManual: number) =>
      api<{ id: string; ajusteManual: number; tiempoEstimadoDias: number; fechaInicioSugerida: string }>(
        `produccion/ordenes/${ordenId}/ajuste`,
        { metodo: "PATCH", cuerpo: { ajusteManual } },
      ),
    onSuccess: () => void clienteDeConsultas.invalidateQueries({ queryKey: ["pedidos"] }),
  });
}
