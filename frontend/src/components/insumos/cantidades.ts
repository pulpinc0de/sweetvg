/** Convierte lo que se escribió en un campo de cantidad ("2,5" o "2.5") en número. Vacío: `undefined`. */
export function leerCantidad(texto: string): number | undefined {
  const limpio = texto.trim().replace(",", ".");
  return limpio === "" ? undefined : Number(limpio);
}

/** Validación de comodidad: un número no negativo, con coma o punto. Las reglas las decide el servidor. */
export function validarCantidad(texto: string): true | string {
  const valor = leerCantidad(texto);
  if (valor === undefined) return true;
  if (Number.isNaN(valor)) return "Ingresá un número. Podés usar coma para los decimales.";
  if (valor < 0) return "No puede ser negativo.";
  return true;
}

/** Una cantidad con su unidad, para mostrar (por ejemplo, "2,5 kg"). */
export function formatearCantidad(valor: number | null, sigla: string, vacio = "—"): string {
  if (valor === null) return vacio;
  return `${valor.toLocaleString("es-AR", { maximumFractionDigits: 3 })} ${sigla}`;
}
