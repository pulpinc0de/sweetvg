const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

/** Fecha de hoy (o de la fecha dada) como `AAAA-MM-DD`, según la hora de Argentina. */
export function fechaLocalISO(fecha: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(fecha);
}
