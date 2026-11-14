"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Elegido,
  HistoricoInsumo,
  HistoricoPresentacion,
  InsumoParaHistorico,
  ProductoParaHistorico,
} from "@/types/historico";

const consulta = (datos: Record<string, string>) => {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(datos)) if (valor) parametros.set(clave, valor);
  return parametros.toString();
};

/** Busca insumos o productos por nombre (solo cuando hay algo escrito). */
export function useBuscarParaHistorico(tipo: "insumo" | "producto", texto: string) {
  const ruta = tipo === "insumo" ? "insumos" : "productos";
  return useQuery({
    queryKey: ["historico-precios", ruta, texto],
    queryFn: ({ signal }) =>
      api<InsumoParaHistorico[] | ProductoParaHistorico[]>(
        `historico-precios/${ruta}?${consulta({ texto })}`,
        { signal },
      ),
    enabled: texto.trim() !== "",
  });
}

export function useHistorico(elegido: Elegido | null, periodo: { desde: string; hasta: string }) {
  return useQuery({
    queryKey: ["historico-precios", elegido, periodo],
    queryFn: ({ signal }) => {
      const ruta = elegido!.tipo === "insumo" ? "insumos" : "presentaciones";
      return api<HistoricoInsumo | HistoricoPresentacion>(
        `historico-precios/${ruta}/${elegido!.id}?${consulta(periodo)}`,
        { signal },
      );
    },
    enabled: elegido !== null,
    placeholderData: keepPreviousData,
  });
}
