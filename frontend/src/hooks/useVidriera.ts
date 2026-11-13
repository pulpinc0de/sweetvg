"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface ProductoParaProducir {
  id: string;
  nombre: string;
  unidadBase: string;
  stock: number;
  escalas: { id: string; unidadesRinde: number; tiempoElaboracionHoras: number }[];
}

export interface ConsumoVerificado {
  insumoId: string;
  nombre: string;
  unidad: string;
  necesario: number;
  disponible: number;
  alcanza: boolean;
  tieneVencidos: boolean;
}

export interface ProduccionCalculada {
  unidadesAAgregar: number;
  insumos: ConsumoVerificado[];
  sePuedeRegistrar: boolean;
}

export interface DatosProduccion {
  productoId: string;
  escalaId: string;
  cantidadEscalas: number;
}

export interface ResultadoDeStock {
  stockNuevo: number;
  desglose: { presentacion: string; cantidad: number }[];
}

export interface ProduccionRegistrada extends ResultadoDeStock {
  unidadesAgregadas: number;
  avisos: string[];
}

export interface DatosMerma {
  productoId: string;
  cantidad: number;
  motivo: string;
}

/** Productos de vidriera que se elaboran con receta, con sus escalas y su stock. */
export function useProductosParaProducir() {
  return useQuery({
    queryKey: ["stock-vidriera", "produccion", "productos"],
    queryFn: ({ signal }) => api<ProductoParaProducir[]>("stock-vidriera/produccion/productos", { signal }),
  });
}

export function useCalcularProduccion() {
  return useMutation({
    mutationFn: (datos: DatosProduccion) =>
      api<ProduccionCalculada>("stock-vidriera/produccion/calcular", { metodo: "POST", cuerpo: datos }),
  });
}

/** Al cambiar el stock se recargan las existencias, los productos y los insumos. */
function useAlCambiarStock() {
  const clienteDeConsultas = useQueryClient();
  return () => {
    void clienteDeConsultas.invalidateQueries({ queryKey: ["stock-vidriera"] });
    void clienteDeConsultas.invalidateQueries({ queryKey: ["insumos"] });
  };
}

export function useRegistrarProduccion() {
  const alCambiar = useAlCambiarStock();
  return useMutation({
    mutationFn: (datos: DatosProduccion) =>
      api<ProduccionRegistrada>("stock-vidriera/produccion", { metodo: "POST", cuerpo: datos }),
    onSuccess: alCambiar,
  });
}

export function useRegistrarMerma() {
  const alCambiar = useAlCambiarStock();
  return useMutation({
    mutationFn: (datos: DatosMerma) =>
      api<ResultadoDeStock>("stock-vidriera/mermas", { metodo: "POST", cuerpo: datos }),
    onSuccess: alCambiar,
  });
}
