import { formatearFechaHora } from '../../../common/utils/fechas';
import type { MensajeCorreo } from '../correo.service';

import { DATOS_DEL_NEGOCIO } from '../../../config/negocio';

/** Dónde se retira: los datos de ejemplo del negocio (ver `config/negocio.ts`). */
export const DIRECCION_DEL_LOCAL = `${DATOS_DEL_NEGOCIO.nombre}, ${DATOS_DEL_NEGOCIO.direccion}`;

export interface LineaDeCompra {
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

interface DatosCompraConfirmada {
  para: string;
  nombre: string;
  numeroVenta: number;
  lineas: LineaDeCompra[];
  /** Lo que descontó el cupón de la campaña; nulo sin cupón. */
  descuentoCupon?: number | null;
  total: number;
  retiro: Date;
  enlace: string;
}

/** Correo al cliente cuando su pago online se acreditó: qué compró, cuánto pagó y cuándo retirarlo. */
export function plantillaCompraConfirmada(
  datos: DatosCompraConfirmada,
): MensajeCorreo {
  const { para, nombre, numeroVenta, lineas, total, retiro, enlace } = datos;
  const cupon = datos.descuentoCupon
    ? `Descuento de tu cupón: −${dinero(datos.descuentoCupon)}`
    : null;
  const cuando = formatearFechaHora(retiro);
  const queMostrar = `Al retirar, mostrá este correo o decí tu número de compra: N° ${numeroVenta}.`;

  const detalleTexto = lineas
    .map(
      (l) =>
        `- ${l.cantidad} × ${l.descripcion}: ${dinero(l.precioUnitario)} c/u = ${dinero(l.subtotal)}`,
    )
    .join('\n');
  const detalleHtml = lineas
    .map(
      (l) =>
        `<tr><td>${l.cantidad} × ${escaparHtml(l.descripcion)}</td>` +
        `<td style="text-align:right">${dinero(l.precioUnitario)}</td>` +
        `<td style="text-align:right">${dinero(l.subtotal)}</td></tr>`,
    )
    .join('');

  return {
    para,
    asunto: `Recibimos tu pago - Compra N° ${numeroVenta}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Recibimos tu pago. Esta es tu compra N° ${numeroVenta}:\n\n` +
      `${detalleTexto}\n\n${cupon ? `${cupon}\n` : ''}Total pagado: ${dinero(total)}\n\n` +
      `Retiro: ${cuando}\n${DIRECCION_DEL_LOCAL}\n${queMostrar}\n\n` +
      `Podés ver el detalle de tu compra acá: ${enlace}\n\nGracias por elegirnos!`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Recibimos tu pago. Esta es tu compra <strong>N° ${numeroVenta}</strong>:</p>` +
      `<table cellpadding="4" style="border-collapse:collapse">` +
      `<tr><th style="text-align:left">Producto</th><th>Precio</th><th>Subtotal</th></tr>` +
      `${detalleHtml}</table>` +
      (cupon ? `<p>${escaparHtml(cupon)}</p>` : '') +
      `<p><strong>Total pagado: ${dinero(total)}</strong></p>` +
      `<p><strong>Retiro:</strong> ${escaparHtml(cuando)}<br>${escaparHtml(DIRECCION_DEL_LOCAL)}</p>` +
      `<p><strong>${escaparHtml(queMostrar)}</strong></p>` +
      `<p><a href="${escaparHtml(enlace)}">Ver el detalle de mi compra</a></p>` +
      `<p>Gracias por elegirnos!</p>`,
  };
}

function dinero(monto: number): string {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(monto);
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
