"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { consultaDeOrden, type OrdenDeLista } from "@/components/ui/SelectorDeOrden";
import { useConEspera } from "@/hooks/useConEspera";
import { api, subirArchivo } from "@/lib/api";
import type {
  BorradorDeReenvio,
  DatosDeEstimacion,
  DatosDeSolicitud,
  Estimacion,
  HorariosDeSolicitud,
  ImagenSubida,
  OpcionesDeSolicitud,
  PedidoPropio,
  SenaIniciada,
  Solicitud,
  TipoPedido,
} from "@/types/solicitudes";

const claveSolicitud = (id: string) => ["solicitud", id] as const;

/** Las opciones del formulario (cubiertas, formas, mesa dulce…) y sus reglas, tal como las decide el servidor. */
export function useOpcionesDeSolicitud() {
  return useQuery({
    queryKey: ["solicitudes", "opciones"] as const,
    queryFn: ({ signal }) => api<OpcionesDeSolicitud>("solicitudes/opciones", { signal }),
    staleTime: 60_000,
  });
}

/** Los días y horas de retiro del tipo de pedido: cada uno exige una anticipación distinta. */
export function useHorariosDeSolicitud(tipo: TipoPedido) {
  return useQuery({
    queryKey: ["solicitudes", "horarios-retiro", tipo] as const,
    queryFn: ({ signal }) =>
      api<HorariosDeSolicitud>(`solicitudes/horarios-retiro?tipo=${tipo}`, {
        signal,
      }),
    staleTime: 30_000,
  });
}

/**
 * El precio estimado de lo que se va armando. Lo calcula el servidor: si la solicitud todavía
 * está incompleta responde con un error y simplemente no hay estimación todavía.
 */
export function useEstimacion(datos: DatosDeEstimacion) {
  const consultado = useConEspera(datos);
  const consulta = useQuery({
    queryKey: ["solicitudes", "estimar", consultado] as const,
    queryFn: ({ signal }) =>
      api<Estimacion>("solicitudes/estimar", {
        metodo: "POST",
        cuerpo: consultado,
        signal,
      }),
    retry: false,
    staleTime: 30_000,
  });
  // Mientras el cliente sigue cambiando datos, lo último calculado ya no corresponde.
  const vigente = consultado === datos && consulta.isSuccess;
  return {
    estimacion: vigente ? consulta.data : undefined,
    calculando: consultado !== datos || consulta.isFetching,
  };
}

/** Sube una imagen de referencia; el servidor revisa el formato y el tamaño. */
export function useSubirImagen() {
  return useMutation({
    mutationFn: (archivo: File) =>
      subirArchivo<ImagenSubida>("solicitudes/imagenes", "imagen", archivo),
  });
}

/** Envía una solicitud nueva o, con `solicitudOriginalId`, reenvía una vencida. */
export function useEnviarSolicitud(solicitudOriginalId?: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosDeSolicitud) =>
      api<Solicitud>(
        solicitudOriginalId ? `solicitudes/${solicitudOriginalId}/reenviar` : "solicitudes",
        { metodo: "POST", cuerpo: datos },
      ),
    onSuccess: (solicitud) => {
      clienteDeConsultas.setQueryData(claveSolicitud(solicitud.id), solicitud);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["mis-pedidos"] });
      if (solicitudOriginalId) {
        // La vencida ya no se puede reenviar: su detalle tiene que volver a pedirse.
        void clienteDeConsultas.invalidateQueries({
          queryKey: claveSolicitud(solicitudOriginalId),
        });
      }
    },
  });
}

/** Los datos de una solicitud vencida para precargar el formulario de reenvío (siempre frescos). */
export function useBorradorDeReenvio(id: string) {
  return useQuery({
    queryKey: ["solicitud", id, "borrador-reenvio"] as const,
    queryFn: ({ signal }) =>
      api<BorradorDeReenvio>(`solicitudes/${id}/borrador-reenvio`, { signal }),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Una solicitud propia, con el detalle de lo que se pidió. */
export function useSolicitud(id: string) {
  return useQuery({
    queryKey: claveSolicitud(id),
    queryFn: ({ signal }) => api<Solicitud>(`solicitudes/${id}`, { signal }),
  });
}

/** Los pedidos y compras del cliente, juntos y ordenados por el servidor (lo más reciente primero). */
export function useMisPedidos(orden: OrdenDeLista) {
  return useQuery({
    queryKey: ["mis-pedidos", orden] as const,
    queryFn: ({ signal }) => api<PedidoPropio[]>(`mis-pedidos?${consultaDeOrden(orden)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

const clavePedido = (id: string) => ["pedido", id] as const;

/** Cada cuánto se vuelve a preguntar si la seña ya se confirmó, mientras se la espera. */
const ESPERA_ENTRE_CONSULTAS_MS = 4_000;

/**
 * Un pedido propio con su estado, su seña y su plazo de cancelación. Mientras el servidor informa
 * que espera la confirmación del pago, le pide que consulte a MercadoPago y vuelve a preguntar
 * cada pocos segundos: así no se depende de que llegue la notificación (webhook).
 */
export function usePedido(id: string) {
  return useQuery({
    queryKey: clavePedido(id),
    queryFn: async ({ signal }) => {
      let pedido = await api<PedidoPropio>(`mis-pedidos/pedidos/${id}`, { signal });
      if (pedido.sena?.esperandoConfirmacion) {
        try {
          await api<void>(`pagos-online/pedidos/${id}/verificar-sena`, { metodo: "POST", signal });
          pedido = await api<PedidoPropio>(`mis-pedidos/pedidos/${id}`, { signal });
        } catch {
          // Si la consulta falla (por ejemplo, MercadoPago no responde), se sigue con lo que había.
        }
      }
      return pedido;
    },
    refetchInterval: (consulta) =>
      consulta.state.data?.sena?.esperandoConfirmacion ? ESPERA_ENTRE_CONSULTAS_MS : false,
  });
}

/** Inicia el pago de la seña: el servidor revisa todo y devuelve la dirección del checkout. */
export function usePagarSena(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => api<SenaIniciada>(`pagos-online/pedidos/${id}/sena`, { metodo: "POST" }),
    // Si el servidor la rechazó (plazo vencido, ya pagada…), el pedido cambió: se vuelve a leer.
    onError: () => void clienteDeConsultas.invalidateQueries({ queryKey: clavePedido(id) }),
  });
}

/** El cliente desiste de un pedido que espera la seña: se cancela sin cargo. */
export function useCancelarPedido(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    // Se manda el estado que el cliente vio: el aviso que confirmó depende de él.
    mutationFn: (estadoVisto: string) =>
      api<PedidoPropio>(`mis-pedidos/pedidos/${id}/cancelar`, {
        metodo: "POST",
        cuerpo: { estadoVisto },
      }),
    onSuccess: (pedido) => {
      clienteDeConsultas.setQueryData(clavePedido(id), pedido);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["mis-pedidos"] });
    },
    // Si el servidor la rechazó (por ejemplo, la seña se acreditó justo antes), el pedido cambió.
    onError: () => void clienteDeConsultas.invalidateQueries({ queryKey: clavePedido(id) }),
  });
}

/** Para cuando la confirmación no llegó: le pide al servidor que consulte cómo quedó el pago. */
export function useVerificarSena(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>(`pagos-online/pedidos/${id}/verificar-sena`, { metodo: "POST" }),
    onSuccess: () => {
      void clienteDeConsultas.invalidateQueries({ queryKey: clavePedido(id) });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["mis-pedidos"] });
    },
  });
}
