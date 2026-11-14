import { diaDeLaSemana, sumarDias } from '../../../common/utils/fechas';
import {
  type IndicadorCapacidad,
  NivelCapacidad,
} from './dto/respuesta-reporte-capacidad.dto';

export const SIN_CAPACIDAD_CONFIGURADA =
  'No configurada. Configurá la capacidad máxima semanal en Parámetros.';

/** La semana (de lunes a domingo) en la que cae un día `AAAA-MM-DD`. */
export function semanaDe(fecha: string): { desde: string; hasta: string } {
  const desde = sumarDias(fecha, 1 - diaDeLaSemana(fecha));
  return { desde, hasta: sumarDias(desde, 6) };
}

/**
 * Ocupación de la semana: pedidos comprometidos sobre la capacidad máxima. Amarillo desde el
 * umbral de alerta y rojo cuando supera el 100 %. Solo informa: no bloquea la toma de pedidos.
 */
export function indicadorDeCapacidad(
  pedidos: number,
  capacidadMaxima: number | null,
  porcentajeAlerta: number,
): IndicadorCapacidad {
  if (!capacidadMaxima || capacidadMaxima <= 0) {
    return {
      pedidos,
      capacidadMaxima: null,
      porcentaje: null,
      porcentajeAlerta,
      nivel: NivelCapacidad.NoConfigurada,
      mensaje: SIN_CAPACIDAD_CONFIGURADA,
    };
  }
  const ocupacion = (pedidos * 100) / capacidadMaxima;
  const nivel =
    ocupacion > 100
      ? NivelCapacidad.Excedida
      : ocupacion >= porcentajeAlerta
        ? NivelCapacidad.Alerta
        : NivelCapacidad.Normal;
  const mensajes: Record<typeof nivel, string> = {
    [NivelCapacidad.Excedida]:
      'La semana superó la capacidad máxima de producción.',
    [NivelCapacidad.Alerta]: 'La semana se está llenando.',
    [NivelCapacidad.Normal]: 'Hay capacidad disponible.',
  };
  return {
    pedidos,
    capacidadMaxima,
    porcentaje: Math.round(ocupacion * 10) / 10,
    porcentajeAlerta,
    nivel,
    mensaje: mensajes[nivel],
  };
}
