"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** Un sabor o relleno con cuántos insumos lleva su receta por kilo (0 si todavía no tiene). */
export interface OpcionConReceta {
  id: string;
  tipo: "Sabor" | "Relleno";
  nombre: string;
  activo: boolean;
  cantidadDeInsumos: number;
}

export interface InsumoParaReceta {
  id: string;
  nombre: string;
  unidad: { id: string; sigla: string };
  unidadesPermitidas: { id: string; sigla: string }[];
}

/** La receta por kilo de un sabor o relleno, como la devuelve el servidor. */
export interface RecetaTorta {
  opcion: { id: string; tipo: "Sabor" | "Relleno"; nombre: string; activo: boolean };
  insumos: { insumoId: string; nombre: string; cantidad: number; unidadMedidaId: string; sigla: string }[];
  insumosDisponibles: InsumoParaReceta[];
}

export interface DatosDeRecetaTorta {
  insumos: { insumoId: string; cantidad: number | null; unidadMedidaId: string }[];
}

const CLAVE = ["parametros", "recetas-torta"] as const;

/** Cuántos insumos lleva la receta por kilo de cada sabor y relleno. */
export function useResumenDeRecetasTorta() {
  return useQuery({
    queryKey: CLAVE,
    queryFn: ({ signal }) => api<OpcionConReceta[]>("recetas-torta", { signal }),
  });
}

export function useRecetaTorta(opcionId: string, habilitado: boolean) {
  return useQuery({
    queryKey: [...CLAVE, opcionId] as const,
    queryFn: ({ signal }) => api<RecetaTorta>(`recetas-torta/${opcionId}`, { signal }),
    enabled: habilitado,
  });
}

/** Reemplaza los insumos de la receta por kilo. El servidor valida todo. */
export function useGuardarRecetaTorta(opcionId: string) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosDeRecetaTorta) =>
      api<RecetaTorta>(`recetas-torta/${opcionId}`, { metodo: "PUT", cuerpo: datos }),
    onSuccess: (receta) => {
      clienteDeConsultas.setQueryData([...CLAVE, opcionId], receta);
      void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE, exact: true });
    },
  });
}
