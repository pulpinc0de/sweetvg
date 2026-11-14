import type { MensajeCorreo } from '../correo.service';

export interface ItemCotizacion {
  insumo: string;
  cantidad: number;
  unidad: string;
}

interface DatosSolicitudCotizacion {
  para: string;
  /** Persona de contacto en el proveedor, si se conoce. */
  contacto: string | null;
  numeroSdc: number;
  items: ItemCotizacion[];
}

/** Correo al proveedor con el pedido de cotización (MI-02). Tono comercial y formal; el PDF va adjunto. */
export function plantillaSolicitudCotizacion(
  datos: DatosSolicitudCotizacion,
): MensajeCorreo {
  const { para, contacto, numeroSdc, items } = datos;
  const saludo = contacto
    ? `Estimado/a ${contacto}:`
    : 'De nuestra consideración:';
  return {
    para,
    asunto: `Solicitud de cotización N° ${numeroSdc} — SweetVG`,
    texto:
      `${saludo}\n\n` +
      `Desde SweetVG les solicitamos cotización de los siguientes insumos:\n\n` +
      `${items.map((i) => `- ${i.insumo}: ${formatearCantidad(i)}`).join('\n')}\n\n` +
      `Adjuntamos la solicitud N° ${numeroSdc} en PDF. Les pedimos que nos indiquen el precio ` +
      `unitario de cada insumo y el plazo de entrega.\n\n` +
      `Quedamos atentos a su respuesta. Saludos cordiales,\nSweetVG`,
    html:
      `<p>${escaparHtml(saludo)}</p>` +
      `<p>Desde SweetVG les solicitamos cotización de los siguientes insumos:</p>` +
      `<table role="presentation" cellpadding="6" cellspacing="0" style="border-collapse: collapse; width: 100%">` +
      `<tr><th align="left" style="border-bottom: 1px solid #e8dccd">Insumo</th>` +
      `<th align="right" style="border-bottom: 1px solid #e8dccd">Cantidad</th></tr>` +
      items
        .map(
          (i) =>
            `<tr><td>${escaparHtml(i.insumo)}</td>` +
            `<td align="right">${escaparHtml(formatearCantidad(i))}</td></tr>`,
        )
        .join('') +
      `</table>` +
      `<p>Adjuntamos la solicitud <strong>N° ${numeroSdc}</strong> en PDF. Les pedimos que nos indiquen ` +
      `el precio unitario de cada insumo y el plazo de entrega.</p>` +
      `<p>Quedamos atentos a su respuesta. Saludos cordiales,<br>SweetVG</p>`,
  };
}

export interface CotizacionPedida {
  numeroSdc: number;
  proveedor: string;
  /** Si el correo al proveedor salió. */
  enviada: boolean;
  items: ItemCotizacion[];
}

interface DatosAvisoAlAdministrador {
  para: string;
  nombre: string;
  cotizaciones: CotizacionPedida[];
  /** Insumos bajo el mínimo por los que no se pudo pedir cotización, con el motivo. */
  sinPedir: string[];
}

/** Correo breve a los administradores: qué insumos quedaron bajos y a quién se les pidió cotización. */
export function plantillaCotizacionesParaAdministrador(
  datos: DatosAvisoAlAdministrador,
): MensajeCorreo {
  const { para, nombre, cotizaciones, sinPedir } = datos;
  const lineaTexto = (c: CotizacionPedida) =>
    `- N° ${c.numeroSdc} a ${c.proveedor}${c.enviada ? '' : ' (NO SE PUDO ENVIAR)'}: ` +
    c.items.map((i) => `${i.insumo} ${formatearCantidad(i)}`).join(', ');
  const lineaHtml = (c: CotizacionPedida) =>
    `<li>N° ${c.numeroSdc} a <strong>${escaparHtml(c.proveedor)}</strong>` +
    (c.enviada
      ? ''
      : ' <strong style="color: #b42318">(no se pudo enviar)</strong>') +
    `: ${escaparHtml(c.items.map((i) => `${i.insumo} ${formatearCantidad(i)}`).join(', '))}</li>`;

  return {
    para,
    asunto: 'Insumos bajo el mínimo: se pidió cotización',
    texto:
      `Hola ${nombre}!\n\n` +
      `Algunos insumos quedaron por debajo de su stock mínimo.\n\n` +
      (cotizaciones.length > 0
        ? `Solicitudes de cotización:\n${cotizaciones.map(lineaTexto).join('\n')}\n\n`
        : '') +
      (sinPedir.length > 0
        ? `No se pudo pedir cotización de:\n${sinPedir.map((s) => `- ${s}`).join('\n')}\n`
        : ''),
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Algunos insumos quedaron por debajo de su stock mínimo.</p>` +
      (cotizaciones.length > 0
        ? `<p>Solicitudes de cotización:</p><ul>${cotizaciones.map(lineaHtml).join('')}</ul>`
        : '') +
      (sinPedir.length > 0
        ? `<p>No se pudo pedir cotización de:</p><ul>${sinPedir
            .map((s) => `<li>${escaparHtml(s)}</li>`)
            .join('')}</ul>`
        : ''),
  };
}

/** Cantidad con coma decimal y hasta tres decimales: "12,5 kg". */
export function formatearCantidad(item: ItemCotizacion): string {
  return `${item.cantidad.toLocaleString('es-AR', { maximumFractionDigits: 3 })} ${item.unidad}`;
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
