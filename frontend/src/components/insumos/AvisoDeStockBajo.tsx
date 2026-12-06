"use client";

import Link from "next/link";
import { useResumenStockBajo } from "@/hooks/useInsumos";

/**
 * Aviso del inicio del panel: cuántos insumos están por debajo de su mínimo. Si no hay ninguno
 * (o no se pudo consultar), no ocupa lugar.
 */
export function AvisoDeStockBajo() {
  const { data } = useResumenStockBajo();
  if (!data || data.bajoMinimo === 0) return null;

  const sobran = data.bajoMinimo - data.nombres.length;
  const lista = data.nombres.join(", ") + (sobran > 0 ? ` y ${sobran} más` : "");

  return (
    <Link
      href="/panel/insumos?bajoStock=1"
      className="flex flex-col gap-1 rounded-2xl border border-error/40 bg-error-bg p-5"
    >
      <span className="font-serif text-xl text-error">
        {data.bajoMinimo === 1 ? "1 insumo con stock bajo" : `${data.bajoMinimo} insumos con stock bajo`}
      </span>
      <span className="text-sm text-ink">
        Por debajo de su mínimo: {lista}. Tocá para ver cuáles reponer.
      </span>
    </Link>
  );
}
