"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { DatosPeriodo, PeriodoCerrado, PeriodoNoLaborable, PeriodoRegistrado } from "@/types/periodos";

const claves = {
  todos: ["periodos-no-laborables"] as const,
  proximos: ["periodos-no-laborables", "proximos"] as const,
};

export function usePeriodosNoLaborables() {
  return useQuery({
    queryKey: claves.todos,
    queryFn: ({ signal }) => api<PeriodoNoLaborable[]>("periodos-no-laborables", { signal }),
  });
}

/** Para el aviso de la tienda: los que todavía no terminaron, sin el motivo. */
export function usePeriodosCerrados() {
  return useQuery({
    queryKey: claves.proximos,
    queryFn: ({ signal }) => api<PeriodoCerrado[]>("periodos-no-laborables/proximos", { signal }),
  });
}

export function useRegistrarPeriodo() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (datos: DatosPeriodo) =>
      api<PeriodoRegistrado>("periodos-no-laborables", { metodo: "POST", cuerpo: datos }),
    onSuccess: () => clienteDeConsultas.invalidateQueries({ queryKey: claves.todos }),
  });
}

export function useEliminarPeriodo() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`periodos-no-laborables/${id}`, { metodo: "DELETE" }),
    onSuccess: () => clienteDeConsultas.invalidateQueries({ queryKey: claves.todos }),
  });
}
