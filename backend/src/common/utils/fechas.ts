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

/** Minutos transcurridos desde la medianoche, según la hora de Argentina. */
export function minutosDelDia(fecha: Date = new Date()): number {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA_HORARIA,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(fecha);
  const valor = (tipo: string) =>
    Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return valor('hour') * 60 + valor('minute');
}

/** Suma (o resta) días a una fecha `AAAA-MM-DD`. */
export function sumarDias(fechaISO: string, dias: number): string {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);
  const resultado = new Date(Date.UTC(anio, mes - 1, dia + dias));
  return resultado.toISOString().slice(0, 10);
}

/** Día de la semana de una fecha `AAAA-MM-DD`: 1 = lunes … 7 = domingo. */
export function diaDeLaSemana(fechaISO: string): number {
  const [anio, mes, dia] = fechaISO.split('-').map(Number);
  const dow = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay(); // 0 = domingo
  return dow === 0 ? 7 : dow;
}

/** El instante que corresponde a una fecha y hora (`HH:mm`) de Argentina (UTC-3, sin horario de verano). */
export function instanteLocal(fechaISO: string, hora: string): Date {
  return new Date(`${fechaISO}T${hora}:00-03:00`);
}
