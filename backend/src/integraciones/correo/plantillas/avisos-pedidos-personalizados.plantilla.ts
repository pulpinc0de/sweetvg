import { formatearMonto as dinero } from '../../../common/utils/dinero';
import { formatearFechaHora } from '../../../common/utils/fechas';
import type { MensajeCorreo } from '../correo.service';

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface DatosNuevaSolicitud {
  para: string;
  nombre: string;
  numeroSolicitud: number;
  /** Si el cliente reenvió una solicitud que había vencido. */
  esReenvio: boolean;
  cliente: string;
  telefono: string | null;
  tipo: string;
  retiro: Date;
  /** Hasta cuándo hay para confirmarla o rechazarla. */
  limiteRespuesta: Date;
  /** La solicitud en el panel. */
  enlace: string;
}

/** Correo al Administrador cuando un cliente envía (o reenvía) una solicitud desde la tienda. */
export function plantillaNuevaSolicitud(
  datos: DatosNuevaSolicitud,
): MensajeCorreo {
  const { para, nombre, numeroSolicitud, esReenvio, cliente, telefono } = datos;
  const que = esReenvio
    ? `${cliente} reenvió una solicitud que había vencido`
    : `${cliente} envió una solicitud nueva`;
  const contacto = telefono ? ` (teléfono ${telefono})` : '';
  const retiro = formatearFechaHora(datos.retiro);
  const limite = formatearFechaHora(datos.limiteRespuesta);
  return {
    para,
    asunto: `Nueva solicitud N° ${numeroSolicitud}: ${datos.tipo} para ${cliente}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `${que}${contacto}.\n\n` +
      `- Solicitud N° ${numeroSolicitud}\n` +
      `- Pedido: ${datos.tipo}\n` +
      `- Retiro pedido para el ${retiro}\n\n` +
      `Hay tiempo para confirmarla o rechazarla hasta el ${limite}. Si no se responde, vence y se le avisa al cliente.\n\n` +
      `Revisala en el panel:\n${datos.enlace}\n`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>${escaparHtml(que)}${escaparHtml(contacto)}.</p>` +
      `<ul><li>Solicitud <strong>N° ${numeroSolicitud}</strong></li>` +
      `<li>Pedido: ${escaparHtml(datos.tipo)}</li>` +
      `<li>Retiro pedido para el ${escaparHtml(retiro)}</li></ul>` +
      `<p>Hay tiempo para confirmarla o rechazarla hasta el <strong>${escaparHtml(limite)}</strong>. ` +
      `Si no se responde, vence y se le avisa al cliente.</p>` +
      `<p><a href="${escaparHtml(datos.enlace)}">Revisar la solicitud en el panel</a></p>`,
  };
}

interface DatosPedidoCancelado {
  numeroPedido: number;
  tipo: string;
  /** La fecha de retiro que quedó libre. */
  retiro: Date;
  /** Si estaba señado; si no, se canceló sin cargo. */
  conSena: boolean;
  montoRetenido: number;
}

interface DatosCanceladoParaAdministrador extends DatosPedidoCancelado {
  para: string;
  nombre: string;
  cliente: string;
  telefono: string | null;
  /** El pedido en el panel. */
  enlace: string;
}

/** Correo al Administrador cuando un cliente cancela un pedido personalizado desde la tienda. */
export function plantillaPedidoCanceladoPorCliente(
  datos: DatosCanceladoParaAdministrador,
): MensajeCorreo {
  const { para, nombre, numeroPedido, cliente, telefono } = datos;
  const contacto = telefono ? ` (teléfono ${telefono})` : '';
  const retiro = formatearFechaHora(datos.retiro);
  const sena = datos.conSena
    ? `Estaba señado: la seña de ${dinero(datos.montoRetenido)} queda retenida (no se reintegra) y se quitó la orden de producción.`
    : 'Todavía no había pagado la seña, así que se canceló sin cargo.';
  return {
    para,
    asunto: `${cliente} canceló el pedido N° ${numeroPedido}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `${cliente}${contacto} canceló desde la tienda su pedido N° ${numeroPedido} (${datos.tipo}).\n\n` +
      `${sena}\n` +
      `Queda libre el retiro del ${retiro}.\n\n` +
      `Ver el pedido en el panel:\n${datos.enlace}\n`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>${escaparHtml(cliente)}${escaparHtml(contacto)} canceló desde la tienda su pedido ` +
      `<strong>N° ${numeroPedido}</strong> (${escaparHtml(datos.tipo)}).</p>` +
      `<p>${escaparHtml(sena)}</p>` +
      `<p>Queda libre el retiro del <strong>${escaparHtml(retiro)}</strong>.</p>` +
      `<p><a href="${escaparHtml(datos.enlace)}">Ver el pedido en el panel</a></p>`,
  };
}

interface DatosCancelacionAlCliente extends DatosPedidoCancelado {
  para: string;
  nombre: string;
  /** "Mis Pedidos" en la tienda. */
  enlace: string;
}

/** Correo al cliente que confirma que su pedido quedó cancelado. */
export function plantillaCancelacionConfirmada(
  datos: DatosCancelacionAlCliente,
): MensajeCorreo {
  const { para, nombre, numeroPedido } = datos;
  const retiro = formatearFechaHora(datos.retiro);
  const sena = datos.conSena
    ? `Como te avisamos antes de pagarla, la seña de ${dinero(datos.montoRetenido)} no se reintegra.`
    : 'Como todavía no habías pagado la seña, no se te cobró nada.';
  return {
    para,
    asunto: `Cancelaste tu pedido N° ${numeroPedido}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Tu pedido N° ${numeroPedido} (${datos.tipo}), que ibas a retirar el ${retiro}, quedó cancelado.\n\n` +
      `${sena}\n\n` +
      `Podés ver tus pedidos en "Mis Pedidos":\n${datos.enlace}\n\n` +
      `Gracias por elegirnos!`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Tu pedido <strong>N° ${numeroPedido}</strong> (${escaparHtml(datos.tipo)}), que ibas a retirar el ` +
      `${escaparHtml(retiro)}, quedó cancelado.</p>` +
      `<p>${escaparHtml(sena)}</p>` +
      `<p>Podés ver tus pedidos en <a href="${escaparHtml(datos.enlace)}">Mis Pedidos</a>.</p>` +
      `<p>Gracias por elegirnos!</p>`,
  };
}
