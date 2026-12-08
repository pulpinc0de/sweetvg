/**
 * Para comparar nombres sin importar mayúsculas, tildes ni espacios:
 * "Cajas Dulces" = "cajas dulces" = "CajasDulces".
 */
export function claveDeComparacion(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]/g, '');
}
