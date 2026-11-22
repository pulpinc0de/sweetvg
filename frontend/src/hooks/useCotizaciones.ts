"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  CotizacionParaProveedor,
  NivelCalificacion,
  RespuestaDeInsumo,
  RondaDetalle,
  RondaResumen,
} from "@/types/cotizaciones";
import type { Pagina } from "@/types/empleados";

export const RONDAS_POR_PAGINA = 15;

const claveRonda = (id: string) => ["cotizaciones", "ronda", id] as const;

/** Las cotizaciones a proveedores, de la más nueva a la más vieja. */
export function useRondas(pagina: number) {
  return useQuery({
    queryKey: ["cotizaciones", "rondas", pagina] as const,
    queryFn: ({ signal }) =>
      api<Pagina<RondaResumen>>(`cotizaciones/rondas?pagina=${pagina}&limite=${RONDAS_POR_PAGINA}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** Una cotización con la comparación por insumo. */
export function useRonda(id: string) {
  return useQuery({
    queryKey: claveRonda(id),
    queryFn: ({ signal }) => api<RondaDetalle>(`cotizaciones/rondas/${id}`, { signal }),
  });
}

/** Una acción sobre la ronda (cerrar, encargar, reenviar un enlace, calificar): devuelve la ronda como quedó. */
function useAccionDeRonda<T>(rondaId: string, ruta: (datos: T) => string, cuerpo?: (datos: T) => unknown) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: T) =>
      api<RondaDetalle>(ruta(datos), { metodo: "POST", cuerpo: cuerpo ? cuerpo(datos) : {} }),
    onSuccess: (ronda) => {
      clienteDeConsultas.setQueryData(claveRonda(rondaId), ronda);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["cotizaciones", "rondas"] });
    },
    // Si el servidor la rechazó (por ejemplo, ya se cerró), la ronda cambió: se vuelve a leer.
    onError: () => void clienteDeConsultas.invalidateQueries({ queryKey: claveRonda(rondaId) }),
  });
}

export const useCerrarRonda = (id: string) => useAccionDeRonda<void>(id, () => `cotizaciones/rondas/${id}/cerrar`);

export const useEncargarRonda = (id: string) =>
  useAccionDeRonda<void>(id, () => `cotizaciones/rondas/${id}/encargar`);

export const useReenviarEnlace = (rondaId: string) =>
  useAccionDeRonda<string>(rondaId, (solicitudId) => `cotizaciones/solicitudes/${solicitudId}/reenviar-enlace`);

export interface Calificacion {
  solicitudId: string;
  despacho: NivelCalificacion;
  precio: NivelCalificacion;
  calidad: NivelCalificacion;
}

export const useCalificarEncargo = (rondaId: string) =>
  useAccionDeRonda<Calificacion>(
    rondaId,
    (datos) => `cotizaciones/solicitudes/${datos.solicitudId}/calificar`,
    ({ despacho, precio, calidad }) => ({ despacho, precio, calidad }),
  );

const claveProveedor = (token: string) => ["cotizacion-proveedor", token] as const;

/** Lo que tiene que cotizar el proveedor con su enlace (sin sesión). */
export function useCotizacionProveedor(token: string) {
  return useQuery({
    queryKey: claveProveedor(token),
    queryFn: ({ signal }) =>
      api<CotizacionParaProveedor>(`cotizacion-proveedor/${encodeURIComponent(token)}`, { signal }),
    retry: false,
  });
}

/** El proveedor guarda (o corrige) sus precios y cantidades. */
export function useResponderCotizacion(token: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (items: RespuestaDeInsumo[]) =>
      api<CotizacionParaProveedor>(`cotizacion-proveedor/${encodeURIComponent(token)}`, {
        metodo: "PUT",
        cuerpo: { items },
      }),
    onSuccess: (cotizacion) => clienteDeConsultas.setQueryData(claveProveedor(token), cotizacion),
  });
}
