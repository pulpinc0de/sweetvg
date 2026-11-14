/**
 * Cálculo del costo de un producto y de cada presentación. Todo se calcula en centavos para no
 * acumular errores de coma flotante, y se devuelve en pesos con dos decimales.
 */

const centavos = (monto: number) => Math.round(monto * 100);
const pesos = (enCentavos: number) => Math.round(enCentavos) / 100;

/** Un insumo de una escala, con su cantidad ya convertida a la unidad del insumo. */
export interface InsumoCosteado {
  cantidadEnUnidadDelInsumo: number;
  precioUnitario: number;
}

/** El desglose del costo de la escala de referencia (o de una caja o pack armado). */
export interface DesgloseCosto {
  ingredientes: number;
  manoDeObra: number;
  /** Lo que aportan los productos que componen una caja o un pack. */
  componentes: number;
  indirectos: number;
  total: number;
  /** Cuántas unidades base salen con ese costo. */
  unidadesRinde: number;
  porUnidadBase: number;
}

/**
 * Costo de una tanda. Los indirectos son un porcentaje del costo directo propio del producto
 * (ingredientes más mano de obra). En una caja o un pack, el costo de los productos que la
 * componen ya incluye sus propios indirectos, así que no se vuelven a cargar sobre ellos.
 */
export function costoDeLaTanda(datos: {
  insumos: InsumoCosteado[];
  horas: number;
  valorHora: number;
  porcentajeIndirectos: number;
  /** Costo de los productos que componen una caja o un pack (cero en un elaborado). */
  componentes: number;
  unidadesRinde: number;
}): DesgloseCosto {
  const ingredientes = datos.insumos.reduce(
    (total, i) =>
      total + i.cantidadEnUnidadDelInsumo * centavos(i.precioUnitario),
    0,
  );
  const manoDeObra = datos.horas * centavos(datos.valorHora);
  const indirectos =
    ((ingredientes + manoDeObra) * datos.porcentajeIndirectos) / 100;
  const componentes = centavos(datos.componentes);
  const total = ingredientes + manoDeObra + indirectos + componentes;
  return {
    ingredientes: pesos(ingredientes),
    manoDeObra: pesos(manoDeObra),
    componentes: pesos(componentes),
    indirectos: pesos(indirectos),
    total: pesos(total),
    unidadesRinde: datos.unidadesRinde,
    porUnidadBase: pesos(total / datos.unidadesRinde),
  };
}

/** Costo, precio base (costo más margen) y margen real de una presentación. */
export function costearPresentacion(datos: {
  porUnidadBase: number;
  unidadesBase: number;
  porcentajeMargen: number;
  precioVenta: number | null;
}): {
  costo: number;
  precioBase: number;
  margenReal: number | null;
  debajoDelCosto: boolean;
} {
  const costo = centavos(datos.porUnidadBase) * datos.unidadesBase;
  const precioBase = (costo * (100 + datos.porcentajeMargen)) / 100;
  const precio =
    datos.precioVenta === null ? null : centavos(datos.precioVenta);
  return {
    costo: pesos(costo),
    precioBase: pesos(precioBase),
    // El margen se mide igual que el que se carga: cuánto se gana sobre el costo.
    margenReal:
      precio === null || costo === 0
        ? null
        : Math.round(((precio - costo) / costo) * 10000) / 100,
    debajoDelCosto: precio !== null && precio < costo,
  };
}
