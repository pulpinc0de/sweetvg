"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type TipoOpcionTorta = "Sabor" | "Relleno";

export interface OpcionTorta {
  id: string;
  tipo: TipoOpcionTorta;
  nombre: string;
  activo: boolean;
}

const CLAVE = ["parametros", "opciones-torta"] as const;
const RUTA = "configuracion/opciones-torta";

/** Todos los sabores y rellenos, también los desactivados. */
export function useOpcionesTorta() {
  return useQuery({
    queryKey: CLAVE,
    queryFn: ({ signal }) => api<OpcionTorta[]>(RUTA, { signal }),
  });
}

function useRefrescar() {
  const clienteDeConsultas = useQueryClient();
  return () => {
    void clienteDeConsultas.invalidateQueries({ queryKey: CLAVE });
    // Los formularios de pedido ofrecen las opciones activas.
    void clienteDeConsultas.invalidateQueries({ queryKey: ["solicitudes"] });
    void clienteDeConsultas.invalidateQueries({ queryKey: ["pedidos-presenciales"] });
  };
}

export function useCrearOpcionTorta() {
  const refrescar = useRefrescar();
  return useMutation({
    mutationFn: (datos: { tipo: TipoOpcionTorta; nombre: string }) =>
      api<OpcionTorta>(RUTA, { metodo: "POST", cuerpo: datos }),
    onSuccess: refrescar,
  });
}

export function useModificarOpcionTorta() {
  const refrescar = useRefrescar();
  return useMutation({
    mutationFn: ({ id, ...cambios }: { id: string; nombre?: string; activo?: boolean }) =>
      api<OpcionTorta>(`${RUTA}/${id}`, { metodo: "PATCH", cuerpo: cambios }),
    onSuccess: refrescar,
  });
}
