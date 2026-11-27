import {
  type CuponDelCorreo,
  parrafoDelCupon,
  textoCategoriaCupon,
  textoPorcentaje,
  textoVencimiento,
} from './campana.calculos';

/** Un renglón de una venta, con lo que hace falta para saber cuánto le descuenta el cupón. */
export interface LineaParaCupon {
  /** La categoría del producto. */
  categoriaId: string;
  cantidad: number;
  precioUnitario: number;
  /** El costo vigente de la presentación; nulo si no está calculado. */
  costoUnitario: number | null;
}

/**
 * Cuánto descuenta el cupón en cada renglón y en total. Solo descuenta en los productos de su
 * categoría (o en todos, si vale para toda la vidriera), y nunca deja un producto por debajo de su
 * costo: el descuento de cada unidad se recorta hasta el costo. Un producto sin costo calculado no
 * tiene descuento. Las cuentas se hacen en centavos enteros.
 */
export function descuentoDelCupon(
  lineas: LineaParaCupon[],
  cupon: { porcentaje: number; categoriaId: string | null },
): { porLinea: number[]; total: number } {
  const porLinea = lineas.map((linea) => {
    if (cupon.categoriaId && linea.categoriaId !== cupon.categoriaId) return 0;
    if (linea.costoUnitario === null) return 0;
    const precio = Math.round(linea.precioUnitario * 100);
    const costo = Math.round(linea.costoUnitario * 100);
    const margen = Math.max(0, precio - costo);
    const descuento = Math.min(
      Math.floor((precio * cupon.porcentaje) / 100),
      margen,
    );
    return (descuento * linea.cantidad) / 100;
  });
  const total =
    porLinea.reduce((suma, monto) => suma + Math.round(monto * 100), 0) / 100;
  return { porLinea, total };
}

/** El correo que recuerda un cupón que está por vencer sin usar. */
export function armarRecordatorio(datos: {
  nombre: string;
  cupon: CuponDelCorreo;
  urlTienda: string;
}): { asunto: string; texto: string; html: string } {
  const { cupon } = datos;
  const asunto = `${datos.nombre}, tu cupón del ${textoPorcentaje(cupon.porcentaje)} vence pronto`;
  const parrafos = [
    `Hola ${datos.nombre}:`,
    `Te recordamos que tu cupón para ${textoCategoriaCupon(cupon.categoria)} vale hasta el ` +
      `${textoVencimiento(cupon.vence)}.`,
    parrafoDelCupon(cupon),
  ];
  const enlace = 'Ir a la tienda';
  const escapar = (texto: string) =>
    texto
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  return {
    asunto,
    texto: `${parrafos.join('\n\n')}\n\n${enlace}: ${datos.urlTienda}`,
    html:
      parrafos.map((p) => `<p>${escapar(p)}</p>`).join('') +
      `<p><a href="${escapar(datos.urlTienda)}" style="color: #8a3b1e; font-weight: bold">` +
      `${enlace}</a></p>`,
  };
}
