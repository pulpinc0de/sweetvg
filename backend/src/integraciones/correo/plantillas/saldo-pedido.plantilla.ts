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

interface DatosPedidoListo {
  para: string;
  nombre: string;
  numeroPedido: number;
  retiro: Date;
  saldoPendiente: number;
  /**
   * El detalle del pedido en la tienda, donde puede pagar el saldo online. Null si el cliente no
   * tiene cuenta en la tienda (se cargó en el local): paga al retirar.
   */
  enlace: string | null;
}

/** Correo al cliente cuando su pedido está listo para retirar: con el saldo y, si tiene cuenta, cómo pagarlo online. */
export function plantillaPedidoListo(datos: DatosPedidoListo): MensajeCorreo {
  const { para, nombre, numeroPedido, enlace, saldoPendiente } = datos;
  const retiro = formatearFechaHora(datos.retiro);
  const saldoTexto =
    saldoPendiente <= 0
      ? 'Ya está todo pago: solo tenés que retirarlo.'
      : enlace
        ? `Te queda por pagar ${dinero(saldoPendiente)}. Podés pagarlo ahora con billetera virtual (${enlace}) o al retirarlo en el local, en efectivo, por transferencia o con QR.`
        : `Te queda por pagar ${dinero(saldoPendiente)}: lo abonás al retirarlo, en efectivo, por transferencia o con QR.`;
  const saldoHtml =
    saldoPendiente <= 0
      ? '<p>Ya está todo pago: solo tenés que retirarlo.</p>'
      : `<p>Te queda por pagar <strong>${dinero(saldoPendiente)}</strong>.</p>` +
        (enlace
          ? `<p><a href="${escaparHtml(enlace)}">Pagar el saldo con billetera virtual</a>, o abonalo al retirarlo en el local (efectivo, transferencia o QR).</p>`
          : '<p>Lo abonás al retirarlo en el local: efectivo, transferencia o QR.</p>');
  return {
    para,
    asunto: `Tu pedido N° ${numeroPedido} está listo`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Tu pedido N° ${numeroPedido} está listo.\n` +
      `Retiro en el local: ${retiro}\n\n` +
      `${saldoTexto}\n\nGracias por elegirnos!`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Tu pedido <strong>N° ${numeroPedido}</strong> está listo.<br>` +
      `Retiro en el local: ${escaparHtml(retiro)}</p>` +
      saldoHtml +
      `<p>Gracias por elegirnos!</p>`,
  };
}

interface DatosSaldoAcreditado {
  para: string;
  nombre: string;
  numeroPedido: number;
  monto: number;
  retiro: Date;
  enlace: string;
}

/** Correo al cliente cuando se acreditó el pago del saldo: el pedido quedó pago por completo. */
export function plantillaSaldoAcreditado(
  datos: DatosSaldoAcreditado,
): MensajeCorreo {
  const { para, nombre, numeroPedido, enlace } = datos;
  const retiro = formatearFechaHora(datos.retiro);
  return {
    para,
    asunto: `Recibimos el pago del saldo - Pedido N° ${numeroPedido}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Recibimos el pago del saldo de ${dinero(datos.monto)}. Tu pedido N° ${numeroPedido} quedó pago por completo.\n` +
      `Retiralo en el local: ${retiro}\n\n` +
      `Podés ver el detalle en Mis Pedidos: ${enlace}\n\nGracias por elegirnos!`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Recibimos el pago del saldo de <strong>${dinero(datos.monto)}</strong>. Tu pedido <strong>N° ${numeroPedido}</strong> quedó pago por completo.</p>` +
      `<p>Retiralo en el local: ${escaparHtml(retiro)}</p>` +
      `<p><a href="${escaparHtml(enlace)}">Ver el detalle en Mis Pedidos</a></p>` +
      `<p>Gracias por elegirnos!</p>`,
  };
}

interface DatosSaldoParaRevisar {
  para: string;
  nombre: string;
  numeroPedido: number;
  cliente: string;
  telefono: string | null;
  motivo: string;
}

/** Alerta al Administrador: un pago del saldo que el sistema no pudo aplicar solo. */
export function plantillaSaldoParaRevisar(
  datos: DatosSaldoParaRevisar,
): MensajeCorreo {
  const { para, nombre, numeroPedido, cliente, motivo } = datos;
  const contacto = datos.telefono ? ` (teléfono ${datos.telefono})` : '';
  return {
    para,
    asunto: `Revisar el pago del saldo del pedido N° ${numeroPedido}`,
    texto:
      `Hola ${nombre}:\n\n` + `${motivo}\n\nCliente: ${cliente}${contacto}.`,
    html:
      `<p>Hola ${escaparHtml(nombre)}:</p>` +
      `<p>${escaparHtml(motivo)}</p>` +
      `<p>Cliente: ${escaparHtml(cliente)}${escaparHtml(contacto)}.</p>`,
  };
}
