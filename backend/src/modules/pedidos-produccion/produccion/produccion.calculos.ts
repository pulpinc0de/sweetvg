import { diaDeLaSemana, sumarDias } from '../../../common/utils/fechas';

/** Los días en que el negocio trabaja: los de la semana con horario de atención, menos los períodos no laborables. */
export interface CalendarioLaborable {
  /** Días de la semana con atención (1 = lunes … 7 = domingo). */
  diasDeAtencion: ReadonlySet<number>;
  /** Fechas `AAAA-MM-DD`, ambos extremos incluidos. */
  periodosNoLaborables: readonly { fechaDesde: string; fechaHasta: string }[];
}

/** Tope de días que se retroceden buscando días laborables; evita un ciclo si no hay ninguno. */
const MAXIMO_DIAS_HACIA_ATRAS = 730;

/**
 * Cuántos días de producción lleva un pedido: las horas de trabajo repartidas en jornadas de
 * `horasPorDia`, redondeadas hacia arriba y con un mínimo de un día. Sin horas (una mesa dulce
 * sola, mientras no haya recetas con su tiempo de elaboración) es un día.
 */
export function calcularDiasDeProduccion(
  horasManoObra: number,
  horasPorDia: number,
): number {
  if (horasManoObra <= 0 || horasPorDia <= 0) return 1;
  // El margen evita que un error de coma flotante (8.000000001 ÷ 8) sume un día de más.
  return Math.max(1, Math.ceil(horasManoObra / horasPorDia - 1e-9));
}

export function esDiaLaborable(
  fechaISO: string,
  calendario: CalendarioLaborable,
): boolean {
  if (!calendario.diasDeAtencion.has(diaDeLaSemana(fechaISO))) return false;
  return !calendario.periodosNoLaborables.some(
    (p) => fechaISO >= p.fechaDesde && fechaISO <= p.fechaHasta,
  );
}

/**
 * El día en que conviene empezar a producir para llegar al retiro: se cuentan hacia atrás
 * `dias` días laborables, empezando por el día anterior al retiro, y se devuelve el más antiguo.
 * Por ejemplo, con 2 días y retiro un sábado, se empieza el jueves (viernes y jueves).
 */
export function calcularInicioSugerido(
  fechaRetiroISO: string,
  dias: number,
  calendario: CalendarioLaborable,
): string {
  let cursor = fechaRetiroISO;
  let contados = 0;
  for (
    let pasos = 0;
    contados < dias && pasos < MAXIMO_DIAS_HACIA_ATRAS;
    pasos++
  ) {
    cursor = sumarDias(cursor, -1);
    if (esDiaLaborable(cursor, calendario)) contados++;
  }
  return cursor;
}
