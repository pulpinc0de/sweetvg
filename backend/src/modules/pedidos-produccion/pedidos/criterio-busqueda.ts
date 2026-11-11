/** Desde cuántos dígitos un número escrito se busca también dentro de los teléfonos. */
export const DIGITOS_MINIMOS_TELEFONO = 4;

/** Qué buscar a partir de lo que escribió el operador en "Buscar Pedido". */
export interface CriterioDeBusqueda {
  /** El texto tal cual, para buscar en el nombre y el apellido del cliente. */
  texto: string;
  /** Si escribió un número (con o sin "N°" o "#"), el número de pedido. */
  numero: number | null;
  /** Si escribió algo que parece un teléfono, solo sus dígitos. */
  digitos: string | null;
}

const NUMERO_DE_PEDIDO = /^(?:n[°º.]?\s*|#)?(\d{1,9})$/i;
const PARECE_TELEFONO = /^[\d\s()+-]+$/;

/**
 * Interpreta lo que escribió el operador: un número de pedido ("21", "N° 21", "#21"), un
 * teléfono con o sin espacios ni guiones, o parte del nombre del cliente. Un número corto es
 * solo un número de pedido; uno más largo se busca también entre los teléfonos.
 */
export function interpretarCriterio(entrada: string): CriterioDeBusqueda {
  const texto = entrada.trim().replace(/\s+/g, ' ');
  const comoNumero = NUMERO_DE_PEDIDO.exec(texto);
  const digitos = PARECE_TELEFONO.test(texto) ? texto.replace(/\D/g, '') : '';
  return {
    texto,
    numero: comoNumero ? Number(comoNumero[1]) : null,
    digitos: digitos.length >= DIGITOS_MINIMOS_TELEFONO ? digitos : null,
  };
}
