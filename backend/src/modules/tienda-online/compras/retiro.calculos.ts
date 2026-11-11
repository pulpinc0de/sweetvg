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

/** Un día en que se atiende, con las horas de retiro (`HH:mm`). */
export interface DiaDeRetiro {
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** Las horas que se pueden elegir. */
  horas: string[];
  /** Las horas de hoy que ya pasaron: se muestran bloqueadas. Los demás días no tienen. */
  horasPasadas: string[];
}

const aMinutos = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

const aTexto = (minutos: number): string =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

export interface OpcionesDeRetiro {
  /** Cuántos días corridos desde hoy hay que esperar como mínimo (por defecto, ninguno). */
  anticipacionDias?: number;
  /** Cuántos días se ofrecen a partir del primero posible (por defecto, `DIAS_A_OFRECER`). */
  cantidadDeDias?: number;
}

/**
 * Los días y horas en que se puede retirar: dentro de los tramos de atención, cada 30 minutos
 * desde el comienzo de cada tramo (la última hora ofrecida es media hora antes de cerrar), sin
 * los días no laborables y respetando la anticipación mínima. Si el primer día posible no se
 * atiende, la lista empieza en el primer día hábil siguiente.
 */
export function calcularDiasDeRetiro(
  tramos: Tramo[],
  periodosNoLaborables: Periodo[],
  ahora: Date,
  {
    anticipacionDias = 0,
    cantidadDeDias = DIAS_A_OFRECER,
  }: OpcionesDeRetiro = {},
): DiaDeRetiro[] {
  const hoy = fechaLocalISO(ahora);
  const minutosAhora = minutosDelDia(ahora);
  const dias: DiaDeRetiro[] = [];

  for (
    let desplazamiento = anticipacionDias;
    desplazamiento < anticipacionDias + cantidadDeDias;
    desplazamiento++
  ) {
    const fecha = sumarDias(hoy, desplazamiento);
    const noLaborable = periodosNoLaborables.some(
      (p) => fecha >= p.fechaDesde && fecha <= p.fechaHasta,
    );
    if (noLaborable) continue;

    const horas: string[] = [];
    const horasPasadas: string[] = [];
    for (const tramo of tramos.filter(
      (t) => t.diaSemana === diaDeLaSemana(fecha),
    )) {
      for (
        let minutos = aMinutos(tramo.horaDesde);
        minutos < aMinutos(tramo.horaHasta);
        minutos += MINUTOS_POR_FRANJA
      ) {
        // Hoy, las horas que ya pasaron (o la actual) no se pueden elegir.
        if (desplazamiento === 0 && minutos <= minutosAhora) {
          horasPasadas.push(aTexto(minutos));
        } else {
          horas.push(aTexto(minutos));
        }
      }
    }
    // Un día en que se atiende se informa siempre; hoy puede no tener ya ninguna hora disponible.
    if (horas.length > 0 || horasPasadas.length > 0) {
      dias.push({ fecha, horas, horasPasadas });
    }
  }
  return dias;
}
