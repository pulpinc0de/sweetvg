"use client";

import Link from "next/link";
import { useResumenVencimientos } from "@/hooks/useInsumos";

/**
 * Aviso del inicio del panel: cuántos lotes de insumos están vencidos o por vencer. Si no hay
 * ninguno (o no se pudo consultar), no ocupa lugar: no es una pantalla, es un recordatorio.
 */
export function AvisoDeVencimientos() {
  const { data } = useResumenVencimientos();
  if (!data || (data.vencidos === 0 && data.porVencer === 0)) return null;

  const partes: string[] = [];
  if (data.vencidos > 0)
    partes.push(`${data.vencidos} ${data.vencidos === 1 ? "lote vencido" : "lotes vencidos"}`);
  if (data.porVencer > 0) {
    partes.push(
      `${data.porVencer} ${data.porVencer === 1 ? "lote vence" : "lotes vencen"} en los próximos ${data.diasAlerta} días`,
    );
  }
  const hayVencidos = data.vencidos > 0;

  return (
    <Link
      href="/panel/lotes-por-vencer"
      className={`flex flex-col gap-1 rounded-xl border p-5 ${
        hayVencidos ? "border-error/40 bg-error-bg" : "border-amber-text/40 bg-butter"
      }`}
    >
      <span className={`font-serif text-xl ${hayVencidos ? "text-error" : "text-amber-text"}`}>
        Lotes de insumos para revisar
      </span>
      <span className="text-sm text-ink">{partes.join(" · ")}. Tocá para ver cuáles son.</span>
    </Link>
  );
}
