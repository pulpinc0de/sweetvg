const ZONA_HORARIA = "America/Argentina/Buenos_Aires";

/** Un precio que ya calculó el servidor, para mostrarlo: `24000` -> `$ 24.000`. */
export function formatearPrecio(monto: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    // Sin centavos cuando el precio es redondo; con ellos cuando no.
    minimumFractionDigits: Number.isInteger(monto) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(monto);
}

/** Momento en hora de Argentina, con el día de la semana: `martes 18/11 a las 10:30`. */
export function formatearDiaYHora(momento: string | null | undefined, vacio = "—"): string {
  if (!momento) return vacio;
  const fecha = new Date(momento);
  if (Number.isNaN(fecha.getTime())) return vacio;
  const parte = (opciones: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-AR", { timeZone: ZONA_HORARIA, ...opciones }).format(fecha);
  const dia = parte({ weekday: "long" });
  const fechaCorta = parte({ day: "2-digit", month: "2-digit" });
  const hora = parte({ hour: "2-digit", minute: "2-digit", hour12: false });
  return `${dia} ${fechaCorta} a las ${hora}`;
}

/** `2026-01-31` -> `31/01/2026`. Se arma con el texto para que la zona horaria no corra el día. */
export function formatearFecha(fecha: string | null | undefined, vacio = "—"): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? "");
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : vacio;
}

/** Momento en hora de Argentina: `31/01/2026 18:30`. */
export function formatearMomento(momento: string | null | undefined, vacio = "—"): string {
  if (!momento) return vacio;
  const fecha = new Date(momento);
  if (Number.isNaN(fecha.getTime())) return vacio;
  const texto = new Intl.DateTimeFormat("es-AR", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(fecha);
  return texto.replace(",", "");
}

/** `2026-11-10` -> `martes, 10 de noviembre de 2026`. */
export function formatearFechaLarga(fecha: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return fecha;
  return new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${fecha}T12:00:00Z`));
}

/** Año y mes (`2026`, `11`) -> `noviembre de 2026`. */
export function formatearMesYAnio(anio: number, mes: number): string {
  return new Intl.DateTimeFormat("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(anio, mes - 1, 15)));
}
