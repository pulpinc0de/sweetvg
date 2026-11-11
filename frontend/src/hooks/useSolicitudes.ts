"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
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
  Solicitud,
  TipoPedido,
} from "@/types/solicitudes";

const ESPERA_AL_ESCRIBIR_MS = 400;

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

/** Devuelve el valor recién cuando dejó de cambiar un instante (para no consultar con cada tecla). */
function useConEspera<T>(valor: T, espera = ESPERA_AL_ESCRIBIR_MS): T {
  const [conEspera, setConEspera] = useState(valor);
  useEffect(() => {
    const temporizador = setTimeout(() => setConEspera(valor), espera);
    return () => clearTimeout(temporizador);
  }, [valor, espera]);
  return conEspera;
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

/** Los pedidos y compras del cliente, juntos y ordenados por fecha de retiro. */
export function useMisPedidos() {
  return useQuery({
    queryKey: ["mis-pedidos"] as const,
    queryFn: ({ signal }) => api<PedidoPropio[]>("mis-pedidos", { signal }),
  });
}
