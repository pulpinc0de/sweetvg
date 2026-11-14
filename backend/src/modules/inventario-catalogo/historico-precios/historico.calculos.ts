import { sumarMontos } from '../../../common/utils/dinero';

/** Un tramo del historial: un valor que rigió desde una fecha hasta otra (o hasta hoy). */
export interface Tramo {
  fechaDesde: Date;
  /** Nula si es el vigente. */
  fechaHasta: Date | null;
}

export interface Variacion {
  /** El valor al comienzo del período. */
  inicial: number;
  /** El valor al final del período. */
  final: number;
  diferencia: number;
  /** Con un decimal; nulo si el valor inicial es cero. */
  porcentaje: number | null;
}

/**
 * Los tramos que estuvieron vigentes en algún momento del período, incluido el que ya regía al
 * empezar: así la evolución arranca con el valor que había el primer día.
 */
export function vigentesEnElPeriodo<T extends Tramo>(
  tramos: T[],
  inicio: Date,
  fin: Date,
): T[] {
  return tramos.filter(
    (t) =>
      t.fechaDesde.getTime() <= fin.getTime() &&
      (t.fechaHasta === null || t.fechaHasta.getTime() > inicio.getTime()),
  );
}

/** Si algún valor nuevo empezó a regir dentro del período. */
export function huboCambiosEnElPeriodo(
  tramos: Tramo[],
  inicio: Date,
  fin: Date,
): boolean {
  return tramos.some(
    (t) =>
      t.fechaDesde.getTime() >= inicio.getTime() &&
      t.fechaDesde.getTime() <= fin.getTime(),
  );
}

/** Cuánto cambió un valor entre el primer y el último tramo del período (del más viejo al más nuevo). */
export function variacion(valores: (number | null)[]): Variacion | null {
  const conValor = valores.filter((v): v is number => v !== null);
  if (conValor.length < 2) return null;
  const inicial = conValor[0];
  const final = conValor[conValor.length - 1];
  return {
    inicial,
    final,
    diferencia: sumarMontos([final, -inicial]),
    porcentaje:
      inicial === 0
        ? null
        : Math.round(((final - inicial) / inicial) * 1000) / 10,
  };
}

/** El margen sobre el costo, como en la ficha del producto: (precio − costo) / costo, con un decimal. */
export function margenSobreCosto(
  costo: number | null,
  precio: number,
): number | null {
  if (costo === null || costo <= 0) return null;
  return Math.round(((precio - costo) / costo) * 1000) / 10;
}
