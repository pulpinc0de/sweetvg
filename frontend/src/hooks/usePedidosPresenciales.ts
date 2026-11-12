"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConEspera } from "@/hooks/useConEspera";
import { api } from "@/lib/api";
import type {
  CapacidadDeLaSemana,
  DatosDeCobro,
  DatosDePresupuesto,
  DatosPedidoPresencial,
  EstadoDeCobro,
  OpcionesPedidoPresencial,
  PedidoPresencialRegistrado,
  PresupuestoPresencial,
  ReciboDeCobro,
} from "@/types/pedidos-presenciales";
import type { HorariosDeSolicitud, TipoPedido } from "@/types/solicitudes";

export function useOpcionesPresenciales() {
  return useQuery({
    queryKey: ["pedidos-presenciales", "opciones"] as const,
    queryFn: ({ signal }) => api<OpcionesPedidoPresencial>("pedidos-presenciales/opciones", { signal }),
    staleTime: 60_000,
  });
}

export function useHorariosPresenciales(tipo: TipoPedido) {
  return useQuery({
    queryKey: ["pedidos-presenciales", "horarios-retiro", tipo] as const,
    queryFn: ({ signal }) =>
      api<HorariosDeSolicitud>(`pedidos-presenciales/horarios-retiro?tipo=${tipo}`, { signal }),
    staleTime: 30_000,
  });
}

/** La carga de la semana del retiro elegido (solo informa). */
export function useCapacidad(fecha: string) {
  return useQuery({
    queryKey: ["pedidos-presenciales", "capacidad", fecha] as const,
    queryFn: ({ signal }) =>
      api<CapacidadDeLaSemana>(`pedidos-presenciales/capacidad?fecha=${fecha}`, { signal }),
    enabled: fecha !== "",
  });
}

/**
 * El precio de lo que se va armando. Lo calcula el servidor: si el pedido todavía está incompleto
 * responde con un error, que se muestra junto a lo que falta.
 */
export function usePresupuestoPresencial(datos: DatosDePresupuesto) {
  const consultado = useConEspera(datos);
  const consulta = useQuery({
    queryKey: ["pedidos-presenciales", "presupuesto", consultado] as const,
    queryFn: ({ signal }) =>
      api<PresupuestoPresencial>("pedidos-presenciales/presupuesto", {
        metodo: "POST",
        cuerpo: consultado,
        signal,
      }),
    retry: false,
    staleTime: 30_000,
  });
  const vigente = consultado === datos;
  return {
    presupuesto: vigente && consulta.isSuccess ? consulta.data : undefined,
    error: vigente && consulta.isError ? consulta.error : null,
    calculando: !vigente || consulta.isFetching,
  };
}

export function useRegistrarPedidoPresencial() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosPedidoPresencial) =>
      api<PedidoPresencialRegistrado>("pedidos-presenciales", { metodo: "POST", cuerpo: datos }),
    onSuccess: () => {
      void clienteDeConsultas.invalidateQueries({ queryKey: ["pedidos"] });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["clientes"] });
    },
  });
}

/** Qué corresponde cobrar del pedido en el mostrador. */
export function useEstadoDeCobro(pedidoId: string, habilitada: boolean) {
  return useQuery({
    queryKey: ["pedidos", "cobro", pedidoId] as const,
    queryFn: ({ signal }) => api<EstadoDeCobro>(`pedidos/${pedidoId}/cobro`, { signal }),
    enabled: habilitada,
    staleTime: 0,
  });
}

export function useRegistrarCobro(pedidoId: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosDeCobro & { montoACobrar: number }) =>
      api<ReciboDeCobro>(`pedidos/${pedidoId}/cobro`, { metodo: "POST", cuerpo: datos }),
    // El pedido cambió (su saldo y, si era la seña, su estado): todo lo que lo muestra se recarga.
    onSuccess: () => void clienteDeConsultas.invalidateQueries({ queryKey: ["pedidos"] }),
  });
}
