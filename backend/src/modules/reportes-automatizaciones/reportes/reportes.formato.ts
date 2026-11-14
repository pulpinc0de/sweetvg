/** Formatos que comparten los reportes al mostrar fechas, horas y cantidades. */

const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

/** `AAAA-MM-DD` → `DD/MM/AAAA`. */
export const fechaCorta = (fecha: string) =>
  fecha.split('-').reverse().join('/');

/** La hora de Argentina de un instante, como `HH:mm`. */
export const horaCorta = (fecha: Date) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA_HORARIA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(fecha);

/** `DD/MM/AAAA HH:mm`, en hora de Argentina. */
export const fechaHoraCorta = (fecha: Date) => {
  const dia = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(fecha);
  return `${fechaCorta(dia)} ${horaCorta(fecha)}`;
};

/** "1 pedido", "3 pedidos". */
export const plural = (cantidad: number, singular: string, varios: string) =>
  `${cantidad} ${cantidad === 1 ? singular : varios}`;

/** Cantidad con coma decimal y hasta tres decimales: "12,5 kg". */
export const cantidadConUnidad = (cantidad: number, unidad: string) =>
  `${cantidad.toLocaleString('es-AR', { maximumFractionDigits: 3 })} ${unidad}`;
