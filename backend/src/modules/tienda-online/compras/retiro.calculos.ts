import {
  diaDeLaSemana,
  fechaLocalISO,
  minutosDelDia,
  sumarDias,
} from '../../../common/utils/fechas';

/** Cuántos días hacia adelante se ofrece retirar (contando hoy). */
export const DIAS_A_OFRECER = 14;

/** Las horas de retiro se ofrecen cada tanto, dentro de cada tramo de atención. */
export const MINUTOS_POR_FRANJA = 30;

interface Tramo {
  diaSemana: number;
  /** `HH:mm` o `HH:mm:ss`. */
  horaDesde: string;
  horaHasta: string;
}

interface Periodo {
  fechaDesde: string;
  fechaHasta: string;
}

/** Un día en que se puede retirar, con las horas disponibles (`HH:mm`). */
export interface DiaDeRetiro {
  /** `AAAA-MM-DD`. */
  fecha: string;
  horas: string[];
}

const aMinutos = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

const aTexto = (minutos: number): string =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/**
 * Los días y horas en que se puede retirar una compra: dentro de los tramos de atención, cada
 * 30 minutos desde el comienzo de cada tramo (la última hora ofrecida es media hora antes de
 * cerrar), sin los días no laborables y solo en el futuro.
 */
export function calcularDiasDeRetiro(
  tramos: Tramo[],
  periodosNoLaborables: Periodo[],
  ahora: Date,
): DiaDeRetiro[] {
  const hoy = fechaLocalISO(ahora);
  const minutosAhora = minutosDelDia(ahora);
  const dias: DiaDeRetiro[] = [];

  for (
    let desplazamiento = 0;
    desplazamiento < DIAS_A_OFRECER;
    desplazamiento++
  ) {
    const fecha = sumarDias(hoy, desplazamiento);
    const noLaborable = periodosNoLaborables.some(
      (p) => fecha >= p.fechaDesde && fecha <= p.fechaHasta,
    );
    if (noLaborable) continue;

    const horas: string[] = [];
    for (const tramo of tramos.filter(
      (t) => t.diaSemana === diaDeLaSemana(fecha),
    )) {
      for (
        let minutos = aMinutos(tramo.horaDesde);
        minutos < aMinutos(tramo.horaHasta);
        minutos += MINUTOS_POR_FRANJA
      ) {
        // Hoy solo quedan las horas que todavía no pasaron.
        if (desplazamiento === 0 && minutos <= minutosAhora) continue;
        horas.push(aTexto(minutos));
      }
    }
    if (horas.length > 0) dias.push({ fecha, horas });
  }
  return dias;
}
