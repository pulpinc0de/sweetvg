"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { consultaDeOrden, type OrdenDeLista } from "@/components/ui/SelectorDeOrden";
import { CLAVE_CARRITO } from "@/hooks/useCarrito";
import { api } from "@/lib/api";
import type {
  Compra,
  CompraDelHistorial,
  CompraIniciada,
  CuponDeLaCompra,
  DatosDeRetiro,
  HorariosDeRetiro,
} from "@/types/compras";

/** Cada cuánto se vuelve a preguntar si el pago ya se confirmó, mientras se lo espera. */
const ESPERA_ENTRE_CONSULTAS_MS = 4_000;

const claveCompra = (id: string) => ["compra", id] as const;

/** Los días y horas en que se puede retirar, según el horario de atención. */
export function useHorariosDeRetiro(habilitado = true) {
  return useQuery({
    queryKey: ["compras", "horarios-retiro"] as const,
    queryFn: ({ signal }) => api<HorariosDeRetiro>("compras/horarios-retiro", { signal }),
    enabled: habilitado,
    // Las horas que ya pasaron dejan de ofrecerse: conviene consultarlas de nuevo al volver.
    staleTime: 30_000,
  });
}

/** Las compras que el cliente ya retiró, de la más reciente a la más antigua, por fecha de compra o de retiro. */
export function useHistorialDeCompras(orden: OrdenDeLista) {
  return useQuery({
    queryKey: ["compras", "historial", orden] as const,
    queryFn: ({ signal }) =>
      api<CompraDelHistorial[]>(`compras/historial?${consultaDeOrden(orden)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/**
 * El cupón de la campaña que el cliente tiene para usar y cuánto le descontaría en el carrito de
 * hoy (lo calcula el servidor). La clave lleva el contenido del carrito: si cambia, se recalcula.
 */
export function useCuponDeLaCompra(contenido: string) {
  return useQuery({
    queryKey: ["compras", "cupon", contenido] as const,
    queryFn: ({ signal }) => api<CuponDeLaCompra>("compras/cupon", { signal }),
    staleTime: 0,
  });
}

/** Cierra la compra: el servidor revisa todo y devuelve la dirección del checkout de pago. */
export function useIniciarCompra() {
  return useMutation({
    mutationFn: (retiro: DatosDeRetiro) =>
      api<CompraIniciada>("compras", { metodo: "POST", cuerpo: retiro }),
  });
}

/**
 * Estado y comprobante de una compra. Mientras el servidor informa que se espera la
 * confirmación del pago, se vuelve a consultar cada pocos segundos.
 */
export function useCompra(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useQuery({
    queryKey: claveCompra(id),
    queryFn: async ({ signal }) => {
      let compra = await api<Compra>(`compras/${id}`, { signal });
      // Mientras se espera la confirmación, se le pide al servidor que consulte la orden a
      // MercadoPago: así no se depende de que llegue la notificación (webhook).
      if (compra.esperandoConfirmacion) {
        try {
          compra = await api<Compra>(`compras/${id}/verificar-pago`, { metodo: "POST", signal });
        } catch {
          // Si la consulta falla (por ejemplo, MercadoPago no responde), se sigue con lo que había.
        }
      }
      // Si el pago ya se acreditó, el carrito que se usó dejó de existir.
      if (compra.estado === "PagadoPendienteDeRetiro") {
        void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_CARRITO });
      }
      return compra;
    },
    refetchInterval: (consulta) =>
      consulta.state.data?.esperandoConfirmacion ? ESPERA_ENTRE_CONSULTAS_MS : false,
  });
}

/** Para cuando la confirmación no llegó: le pide al servidor que consulte cómo quedó el pago. */
export function useVerificarPago(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => api<Compra>(`compras/${id}/verificar-pago`, { metodo: "POST" }),
    onSuccess: (compra) => {
      clienteDeConsultas.setQueryData(claveCompra(id), compra);
      if (compra.estado === "PagadoPendienteDeRetiro") {
        void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE_CARRITO });
      }
    },
  });
}
