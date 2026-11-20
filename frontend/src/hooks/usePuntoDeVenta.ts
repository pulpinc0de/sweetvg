"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useConEspera } from "@/hooks/useConEspera";
import { api } from "@/lib/api";
import type { Pagina } from "@/types/empleados";
import type {
  CatalogoDelMostrador,
  CierreRegistrado,
  CobroDePedidoResumen,
  ComprobanteDeVenta,
  DatosDeRegistroDeVenta,
  DatosDeVenta,
  EstadoDeLaCaja,
  FiltrosDeCobros,
  FiltrosDeVentas,
  VentaCalculada,
  VentaResumen,
} from "@/types/punto-venta";

export const VENTAS_POR_PAGINA = 15;

/** Solo los filtros completados: un filtro vacío no se manda. */
function armarConsulta(valores: Record<string, string | number>): string {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(valores)) {
    const texto = String(valor).trim();
    if (texto) parametros.set(clave, texto);
  }
  return parametros.toString();
}

/** Los productos de vidriera con su stock de hoy. */
export function useCatalogoDelMostrador() {
  return useQuery({
    queryKey: ["punto-venta", "productos"] as const,
    queryFn: ({ signal }) => api<CatalogoDelMostrador>("punto-venta/productos", { signal }),
  });
}

/**
 * Los totales de lo que se va armando. Los calcula el servidor: si algo no se puede vender (por
 * ejemplo, no alcanza el stock) responde con un error, que se muestra junto a la línea.
 */
export function useCalculoDeVenta(datos: (DatosDeVenta & { montoRecibido?: number }) | null) {
  const consultado = useConEspera(datos, 300);
  const consulta = useQuery({
    queryKey: ["punto-venta", "calculo", consultado] as const,
    queryFn: ({ signal }) =>
      api<VentaCalculada>("punto-venta/ventas/calcular", {
        metodo: "POST",
        cuerpo: consultado,
        signal,
      }),
    enabled: consultado !== null,
    retry: false,
    staleTime: 0,
  });
  const vigente = consultado === datos;
  return {
    calculo: vigente && consulta.isSuccess ? consulta.data : undefined,
    error: vigente && consulta.isError ? consulta.error : null,
    calculando: datos !== null && (!vigente || consulta.isFetching),
  };
}

export function useRegistrarVenta() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosDeRegistroDeVenta) =>
      api<ComprobanteDeVenta>("punto-venta/ventas", { metodo: "POST", cuerpo: datos }),
    // Cambió el stock, el listado de ventas, la caja y la última compra del cliente.
    onSuccess: () => {
      void clienteDeConsultas.invalidateQueries({ queryKey: ["punto-venta"] });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["cierre-caja"] });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["clientes"] });
    },
  });
}

/** Buscar Venta Histórica, paginada por el servidor. */
export function useBuscarVentas(filtros: FiltrosDeVentas) {
  return useQuery({
    queryKey: ["punto-venta", "ventas", filtros] as const,
    queryFn: ({ signal }) =>
      api<Pagina<VentaResumen>>(
        `punto-venta/ventas?${armarConsulta({ ...filtros, limite: VENTAS_POR_PAGINA })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

/** Las señas y los saldos cobrados de los pedidos personalizados, con los filtros elegidos. */
export function useBuscarCobrosDePedidos(filtros: FiltrosDeCobros) {
  return useQuery({
    queryKey: ["punto-venta", "cobros-de-pedidos", filtros] as const,
    queryFn: ({ signal }) =>
      api<Pagina<CobroDePedidoResumen>>(
        `punto-venta/cobros-de-pedidos?${armarConsulta({ ...filtros, limite: VENTAS_POR_PAGINA })}`,
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useDetalleDeVenta(id: string) {
  return useQuery({
    queryKey: ["punto-venta", "venta", id] as const,
    queryFn: ({ signal }) => api<ComprobanteDeVenta>(`punto-venta/ventas/${id}`, { signal }),
  });
}

/** El cliente retiró su compra online: queda como retirada y pasa a su historial. */
export function useMarcarRetirada(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<ComprobanteDeVenta>(`punto-venta/ventas/${id}/retirar`, { metodo: "POST" }),
    onSuccess: (venta) => {
      clienteDeConsultas.setQueryData(["punto-venta", "venta", id], venta);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["punto-venta"] });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["clientes"] });
    },
  });
}

export function useAnularVenta(id: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<ComprobanteDeVenta>(`punto-venta/ventas/${id}/anular`, { metodo: "POST" }),
    onSuccess: (venta) => {
      clienteDeConsultas.setQueryData(["punto-venta", "venta", id], venta);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["punto-venta"] });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["cierre-caja"] });
      void clienteDeConsultas.invalidateQueries({ queryKey: ["clientes"] });
    },
  });
}

/** La caja de hoy: abierta (con lo que se cerraría) o ya cerrada. */
export function useCajaDeHoy() {
  return useQuery({
    queryKey: ["cierre-caja", "hoy"] as const,
    queryFn: ({ signal }) => api<EstadoDeLaCaja>("cierre-caja/hoy", { signal }),
    staleTime: 0,
  });
}

export function useConfirmarCierre() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: () => api<CierreRegistrado>("cierre-caja", { metodo: "POST" }),
    onSuccess: (cierre) => {
      const cerrada: EstadoDeLaCaja = { cerrado: true, cierre };
      clienteDeConsultas.setQueryData(["cierre-caja", "hoy"], cerrada);
      void clienteDeConsultas.invalidateQueries({ queryKey: ["punto-venta"] });
    },
  });
}

/** Dirección del PDF del cierre (lo baja el navegador a través del proxy). */
export function rutaDelPdfDelCierre(id: string): string {
  return `/api/cierre-caja/${id}/pdf`;
}
