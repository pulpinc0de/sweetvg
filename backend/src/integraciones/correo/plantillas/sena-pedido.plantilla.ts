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

/** El aviso que el cliente tiene que ver antes de cancelar y que se repite al confirmar la seña. */
export const AVISO_SENA_NO_REINTEGRABLE =
  'Si cancelás este pedido, la seña abonada no será reintegrada.';

interface DatosSenaAcreditada {
  para: string;
  nombre: string;
  numeroPedido: number;
  montoSena: number;
  saldoPendiente: number;
  retiro: Date;
  /** Hasta cuándo se puede cancelar. */
  fechaLimiteCancelacion: Date;
  enlace: string;
}

/** Correo al cliente cuando su seña se acreditó: el pedido quedó confirmado. */
export function plantillaSenaAcreditada(
  datos: DatosSenaAcreditada,
): MensajeCorreo {
  const { para, nombre, numeroPedido, enlace } = datos;
  const retiro = formatearFechaHora(datos.retiro);
  const limite = formatearFechaHora(datos.fechaLimiteCancelacion);
  return {
    para,
    asunto: `Recibimos tu seña - Pedido N° ${numeroPedido} confirmado`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Recibimos tu seña de ${dinero(datos.montoSena)}. Tu pedido N° ${numeroPedido} quedó confirmado.\n\n` +
      `Saldo a pagar al retirar: ${dinero(datos.saldoPendiente)}\n` +
      `Retiro: ${retiro}\n` +
      `Podés cancelarlo hasta el ${limite}, siempre que todavía no haya entrado en producción.\n\n` +
      `${AVISO_SENA_NO_REINTEGRABLE}\n\n` +
      `Podés ver el detalle en Mis Pedidos: ${enlace}\n\nGracias por elegirnos!`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Recibimos tu seña de <strong>${dinero(datos.montoSena)}</strong>. Tu pedido <strong>N° ${numeroPedido}</strong> quedó confirmado.</p>` +
      `<p>Saldo a pagar al retirar: <strong>${dinero(datos.saldoPendiente)}</strong><br>` +
      `Retiro: ${escaparHtml(retiro)}</p>` +
      `<p>Podés cancelarlo hasta el <strong>${escaparHtml(limite)}</strong>, siempre que todavía no haya entrado en producción.</p>` +
      `<p><strong>${AVISO_SENA_NO_REINTEGRABLE}</strong></p>` +
      `<p><a href="${escaparHtml(enlace)}">Ver el detalle en Mis Pedidos</a></p>` +
      `<p>Gracias por elegirnos!</p>`,
  };
}

interface DatosPedidoSenado {
  para: string;
  nombre: string;
  numeroPedido: number;
  cliente: string;
  /** Por ejemplo "Torta personalizada". */
  tipo: string;
  retiro: Date;
  montoSena: number;
  /** Desde cuándo conviene empezar a producir. */
  inicioSugerido: string;
}

/** Aviso interno al Administrador: ingresó un pedido con la seña acreditada. */
export function plantillaPedidoSenadoParaAdministrador(
  datos: DatosPedidoSenado,
): MensajeCorreo {
  const { para, nombre, numeroPedido, cliente, tipo, inicioSugerido } = datos;
  const retiro = formatearFechaHora(datos.retiro);
  return {
    para,
    asunto: `Nuevo pedido señado N° ${numeroPedido}: ${cliente}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Ingresó un pedido con la seña acreditada.\n\n` +
      `Pedido N° ${numeroPedido} - ${tipo}\n` +
      `Cliente: ${cliente}\n` +
      `Seña: ${dinero(datos.montoSena)}\n` +
      `Retiro: ${retiro}\n` +
      `Inicio de producción sugerido: ${inicioSugerido}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Ingresó un pedido con la seña acreditada.</p>` +
      `<p><strong>Pedido N° ${numeroPedido}</strong> - ${escaparHtml(tipo)}<br>` +
      `Cliente: ${escaparHtml(cliente)}<br>` +
      `Seña: ${dinero(datos.montoSena)}<br>` +
      `Retiro: ${escaparHtml(retiro)}<br>` +
      `Inicio de producción sugerido: ${escaparHtml(inicioSugerido)}</p>`,
  };
}

interface DatosSenaParaRevisar {
  para: string;
  nombre: string;
  numeroPedido: number;
  cliente: string;
  telefono: string | null;
  /** Qué pasó, en lenguaje natural. */
  motivo: string;
}

/** Alerta al Administrador: un pago de seña no se pudo aplicar solo y hay que resolverlo a mano. */
export function plantillaSenaParaRevisar(
  datos: DatosSenaParaRevisar,
): MensajeCorreo {
  const { para, nombre, numeroPedido, cliente, telefono, motivo } = datos;
  const contacto = telefono
    ? `Su teléfono: ${telefono}.`
    : 'No tiene un teléfono cargado.';
  return {
    para,
    asunto: `Revisar el pago de la seña del pedido N° ${numeroPedido}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `El pago de la seña del pedido N° ${numeroPedido} (${cliente}) necesita tu revisión.\n\n` +
      `${motivo}\n\n${contacto}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>El pago de la seña del pedido <strong>N° ${numeroPedido}</strong> (${escaparHtml(cliente)}) necesita tu revisión.</p>` +
      `<p>${escaparHtml(motivo)}</p><p>${escaparHtml(contacto)}</p>`,
  };
}

interface DatosPedidoCancelado {
  para: string;
  nombre: string;
  numeroPedido: number;
  enlace: string;
}

/** Correo al cliente cuando su pedido se canceló porque no pagó la seña a tiempo. */
export function plantillaPedidoCanceladoPorSenaImpaga(
  datos: DatosPedidoCancelado,
): MensajeCorreo {
  const { para, nombre, numeroPedido, enlace } = datos;
  return {
    para,
    asunto: `Cancelamos tu pedido N° ${numeroPedido}: no recibimos la seña`,
    texto:
      `Hola ${nombre}!\n\n` +
      `Cancelamos tu pedido N° ${numeroPedido} porque no recibimos la seña dentro del plazo.\n` +
      `No se te cobró nada. Si todavía lo querés, podés enviar una nueva solicitud: ${enlace}`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>Cancelamos tu pedido <strong>N° ${numeroPedido}</strong> porque no recibimos la seña dentro del plazo.</p>` +
      `<p>No se te cobró nada. Si todavía lo querés, podés <a href="${escaparHtml(enlace)}">enviar una nueva solicitud</a>.</p>`,
  };
}
