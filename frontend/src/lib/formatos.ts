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

/** `2026-11-02` -> `lun 02/11`: el día de la semana ayuda a elegir cuándo retirar. */
export function formatearDiaConSemana(fecha: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!partes) return fecha;
  // Mediodía en UTC: así la zona horaria no puede correr el día.
  const instante = new Date(`${fecha}T12:00:00Z`);
  const dia = new Intl.DateTimeFormat("es-AR", { weekday: "short", timeZone: "UTC" })
    .format(instante)
    .replace(".", "");
  return `${dia} ${partes[3]}/${partes[2]}`;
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
