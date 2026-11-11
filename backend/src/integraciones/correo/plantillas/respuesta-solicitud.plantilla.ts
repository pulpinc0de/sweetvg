import { formatearFechaHora } from '../../../common/utils/fechas';
import type { MensajeCorreo } from '../correo.service';

const dinero = (monto: number): string =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(
    monto,
  );

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface DatosSolicitudConfirmada {
  para: string;
  nombre: string;
  numeroSolicitud: number;
  numeroPedido: number;
  total: number;
  montoSena: number;
  fechaLimiteSena: Date;
  retiro: Date;
  /** Mensaje del negocio, si lo hubo. */
  nota: string | null;
  /** Dirección de "Mis Pedidos", desde donde se paga la seña. */
  enlace: string;
}

/** Correo al cliente cuando el negocio confirmó su solicitud: cuánto es, cuánto es la seña y hasta cuándo pagarla. */
export function plantillaSolicitudConfirmada(
  datos: DatosSolicitudConfirmada,
): MensajeCorreo {
  const { para, nombre, numeroSolicitud, numeroPedido, enlace } = datos;
  const limite = formatearFechaHora(datos.fechaLimiteSena);
  const retiro = formatearFechaHora(datos.retiro);
  const aviso = 'La seña no se reintegra en caso de cancelación.';
  return {
    para,
    asunto: `Confirmamos tu solicitud N° ${numeroSolicitud}: pagá la seña para reservar tu pedido`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Confirmamos tu solicitud N° ${numeroSolicitud}. Es tu pedido N° ${numeroPedido}.\n\n` +
      `Precio total: ${dinero(datos.total)}\n` +
      `Seña a pagar: ${dinero(datos.montoSena)}\n` +
      `Retiro: ${retiro}\n` +
      `Tenés hasta el ${limite} para pagar la seña; si no, el pedido se cancela.\n` +
      (datos.nota ? `\nMensaje del negocio: ${datos.nota}\n` : '') +
      `\nPodés pagarla desde "Mis Pedidos": ${enlace}\n\n${aviso}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Confirmamos tu solicitud <strong>N° ${numeroSolicitud}</strong>. Es tu pedido <strong>N° ${numeroPedido}</strong>.</p>` +
      `<p>Precio total: <strong>${dinero(datos.total)}</strong><br>` +
      `Seña a pagar: <strong>${dinero(datos.montoSena)}</strong><br>` +
      `Retiro: ${escaparHtml(retiro)}</p>` +
      `<p>Tenés hasta el <strong>${escaparHtml(limite)}</strong> para pagar la seña; si no, el pedido se cancela.</p>` +
      (datos.nota
        ? `<p><em>Mensaje del negocio:</em> ${escaparHtml(datos.nota)}</p>`
        : '') +
      `<p><a href="${escaparHtml(enlace)}">Pagar la seña desde Mis Pedidos</a></p>` +
      `<p><strong>${aviso}</strong></p>`,
  };
}

interface DatosSolicitudRechazada {
  para: string;
  nombre: string;
  numeroSolicitud: number;
  motivo: string;
  mensaje: string | null;
  /** Dirección para pedir de nuevo. */
  enlace: string;
}

/** Correo al cliente cuando el negocio no pudo aceptar su solicitud, con el motivo. */
export function plantillaSolicitudRechazada(
  datos: DatosSolicitudRechazada,
): MensajeCorreo {
  const { para, nombre, numeroSolicitud, motivo, mensaje, enlace } = datos;
  return {
    para,
    asunto: `No pudimos aceptar tu solicitud N° ${numeroSolicitud}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Lamentablemente no pudimos aceptar tu solicitud N° ${numeroSolicitud}.\n\n` +
      `Motivo: ${motivo}\n` +
      (mensaje ? `Mensaje del negocio: ${mensaje}\n` : '') +
      `\nNo se te cobró nada. Podés enviar una nueva solicitud cuando quieras: ${enlace}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Lamentablemente no pudimos aceptar tu solicitud <strong>N° ${numeroSolicitud}</strong>.</p>` +
      `<p>Motivo: <strong>${escaparHtml(motivo)}</strong></p>` +
      (mensaje
        ? `<p><em>Mensaje del negocio:</em> ${escaparHtml(mensaje)}</p>`
        : '') +
      `<p>No se te cobró nada. Podés <a href="${escaparHtml(enlace)}">enviar una nueva solicitud</a> cuando quieras.</p>`,
  };
}

interface DatosAvisoSinCorreo {
  para: string;
  nombre: string;
  /** Qué respuesta no pudo llegar (por ejemplo, "la confirmación de la solicitud N° 7"). */
  que: string;
  cliente: string;
  telefono: string | null;
}

/** Correo al Administrador cuando no se pudo avisar a un cliente: hay que llamarlo. */
export function plantillaClienteSinAviso(
  datos: DatosAvisoSinCorreo,
): MensajeCorreo {
  const { para, nombre, que, cliente, telefono } = datos;
  const contacto = telefono
    ? `Su teléfono: ${telefono}.`
    : 'No tiene un teléfono cargado.';
  return {
    para,
    asunto: `No pudimos avisarle a ${cliente}: hay que llamarlo`,
    texto:
      `Hola ${nombre}!\n\n` +
      `No se pudo enviar por correo ${que} a ${cliente}. Ya figura en "Mis Pedidos" de su cuenta, pero conviene avisarle.\n${contacto}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>No se pudo enviar por correo ${escaparHtml(que)} a <strong>${escaparHtml(cliente)}</strong>. ` +
      `Ya figura en "Mis Pedidos" de su cuenta, pero conviene avisarle.</p><p>${escaparHtml(contacto)}</p>`,
  };
}
