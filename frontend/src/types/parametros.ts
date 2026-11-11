/** Lo que devuelve la API de parámetros. Los rangos y las explicaciones los define el servidor. */

export type GrupoDeParametros =
  | "Pedidos y plazos"
  | "Precios y producción"
  | "Capacidad y alertas"
  | "Descuentos";

export interface Parametro {
  clave: string;
  grupo: GrupoDeParametros;
  etiqueta: string;
  descripcion: string;
  /** Lo que se escribe junto al valor: "días", "%", "$"… */
  unidad: string;
  /** Si solo admite números enteros; si no, hasta dos decimales. */
  entero: boolean;
  minimo: number;
  maximo: number;
  valor: number;
}

/** Los parámetros a cambiar: se mandan solo los que cambiaron. */
export type CambiosDeParametros = Record<string, number>;
