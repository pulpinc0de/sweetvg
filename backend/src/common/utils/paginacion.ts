export const LIMITE_POR_DEFECTO = 20;
export const LIMITE_MAXIMO = 100;

/** Forma de toda respuesta paginada de la API. */
export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  limite: number;
}

/** Cuántos registros saltear para llegar a la página pedida (la primera es la 1). */
export function registrosASaltear(pagina: number, limite: number): number {
  return (pagina - 1) * limite;
}

/** Escapa `%`, `_` y `\` para buscar texto literal dentro de un `ILIKE`. */
export function escaparBusqueda(texto: string): string {
  return texto.replace(/[\\%_]/g, (caracter) => `\\${caracter}`);
}
