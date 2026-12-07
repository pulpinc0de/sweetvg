import { escaparBusqueda } from './paginacion';

const CON_TILDE = 'áéíóúü';
const SIN_TILDE = 'aeiouu';

/** Minúsculas y sin tildes (la ñ se conserva: es otra letra). Para comparar sin que importen los acentos. */
export function sinTildes(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/[áéíóúü]/g, (letra) => SIN_TILDE[CON_TILDE.indexOf(letra)]);
}

/**
 * La columna en minúsculas y sin tildes, para usar en un `LIKE` junto con `patronDeBusqueda`:
 * así "azucar" encuentra "Azúcar" y al revés.
 */
export function columnaSinTildes(columna: string): string {
  return `translate(lower(${columna}), '${CON_TILDE}', '${SIN_TILDE}')`;
}

/** El texto buscado, listo para el `LIKE`: sin tildes, escapado y con comodines a los lados. */
export function patronDeBusqueda(texto: string): string {
  return `%${escaparBusqueda(sinTildes(texto))}%`;
}
