/**
 * Cuentas con cantidades de insumo (hasta tres decimales) sin errores de coma flotante:
 * se hacen en milésimas enteras (0,1 + 0,2 da 0,3 y no 0,30000000000000004).
 */
const ESCALA = 1000;

const aMilesimas = (cantidad: number) => Math.round(cantidad * ESCALA);

export function sumarCantidades(cantidades: number[]): number {
  return cantidades.reduce((total, c) => total + aMilesimas(c), 0) / ESCALA;
}

export function restarCantidades(minuendo: number, sustraendo: number): number {
  return (aMilesimas(minuendo) - aMilesimas(sustraendo)) / ESCALA;
}

export function menorCantidad(a: number, b: number): number {
  return aMilesimas(a) <= aMilesimas(b) ? a : b;
}

/** Un lote de donde se puede descontar, en el orden en que hay que usarlos. */
export interface LoteDisponible {
  id: string;
  cantidadRestante: number;
}

/** Cuánto se descuenta de cada lote. */
export interface Descuento {
  loteId: string;
  cantidad: number;
  /** Lo que le queda al lote después del descuento. */
  restante: number;
}

/**
 * Reparte la cantidad entre los lotes en el orden dado (el que vence primero, primero: FEFO),
 * hasta cubrirla. Devuelve `null` si entre todos no alcanzan.
 */
/**
 * Igual que `repartirFEFO`, pero cada lote solo da lo que tiene libre (su saldo menos lo
 * reservado para pedidos). El restante de cada descuento es el saldo real del lote.
 */
export function repartirLibreFEFO(
  lotes: { lote: LoteDisponible; libre: number }[],
  cantidad: number,
): Descuento[] | null {
  const descuentos = repartirFEFO(
    lotes.map(({ lote, libre }) => ({ ...lote, cantidadRestante: libre })),
    cantidad,
  );
  if (!descuentos) return null;
  const saldos = new Map(
    lotes.map(({ lote }) => [lote.id, lote.cantidadRestante]),
  );
  return descuentos.map((d) => ({
    ...d,
    restante: restarCantidades(saldos.get(d.loteId)!, d.cantidad),
  }));
}

export function repartirFEFO(
  lotes: LoteDisponible[],
  cantidad: number,
): Descuento[] | null {
  let pendiente = cantidad;
  const descuentos: Descuento[] = [];
  for (const lote of lotes) {
    if (aMilesimas(pendiente) <= 0) break;
    if (aMilesimas(lote.cantidadRestante) <= 0) continue;
    const tomado = menorCantidad(lote.cantidadRestante, pendiente);
    descuentos.push({
      loteId: lote.id,
      cantidad: tomado,
      restante: restarCantidades(lote.cantidadRestante, tomado),
    });
    pendiente = restarCantidades(pendiente, tomado);
  }
  return aMilesimas(pendiente) > 0 ? null : descuentos;
}
