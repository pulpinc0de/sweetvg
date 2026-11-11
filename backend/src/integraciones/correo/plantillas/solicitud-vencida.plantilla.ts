import { formatearFechaHora } from '../../../common/utils/fechas';
import type { MensajeCorreo } from '../correo.service';

interface DatosSolicitudVencida {
  para: string;
  nombre: string;
  numeroSolicitud: number;
  /** Dirección de "Mis Pedidos", desde donde se reenvía. */
  enlace: string;
}

/** Correo al cliente cuando el negocio no pudo responder su solicitud a tiempo. */
export function plantillaSolicitudVencida(
  datos: DatosSolicitudVencida,
): MensajeCorreo {
  const { para, nombre, numeroSolicitud, enlace } = datos;
  return {
    para,
    asunto: `No pudimos responder tu solicitud N° ${numeroSolicitud} a tiempo`,
    texto:
      `Hola ${nombre}!\n\n` +
      `No pudimos responder a tiempo tu solicitud N° ${numeroSolicitud}, y por eso venció. Te pedimos disculpas.\n\n` +
      `No hace falta que vuelvas a cargar todo: podés reenviarla con los mismos datos desde "Mis Pedidos":\n${enlace}\n\n` +
      `Gracias por tu paciencia!`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>No pudimos responder a tiempo tu solicitud <strong>N° ${numeroSolicitud}</strong>, y por eso venció. Te pedimos disculpas.</p>` +
      `<p>No hace falta que vuelvas a cargar todo: podés reenviarla con los mismos datos desde ` +
      `<a href="${escaparHtml(enlace)}">Mis Pedidos</a>.</p>` +
      `<p>Gracias por tu paciencia!</p>`,
  };
}

export interface SolicitudVencidaParaAdministrador {
  numeroSolicitud: number;
  cliente: string;
  tipo: string;
  fechaRetiro: Date;
}

interface DatosAvisoAlAdministrador {
  para: string;
  nombre: string;
  solicitudes: SolicitudVencidaParaAdministrador[];
}

/** Correo al Administrador con las solicitudes que vencieron sin que nadie las respondiera. */
export function plantillaSolicitudesVencidasParaAdministrador(
  datos: DatosAvisoAlAdministrador,
): MensajeCorreo {
  const { para, nombre, solicitudes } = datos;
  const cantidad = solicitudes.length;
  const titulo =
    cantidad === 1
      ? '1 solicitud venció sin respuesta'
      : `${cantidad} solicitudes vencieron sin respuesta`;
  const lineaTexto = (s: SolicitudVencidaParaAdministrador) =>
    `- N° ${s.numeroSolicitud} · ${s.cliente} · ${s.tipo} · retiro pedido para el ${formatearFechaHora(s.fechaRetiro)}`;
  const lineaHtml = (s: SolicitudVencidaParaAdministrador) =>
    `<li>N° ${s.numeroSolicitud} · ${escaparHtml(s.cliente)} · ${escaparHtml(s.tipo)} · ` +
    `retiro pedido para el ${escaparHtml(formatearFechaHora(s.fechaRetiro))}</li>`;

  return {
    para,
    asunto: `${titulo.charAt(0).toUpperCase()}${titulo.slice(1)}`,
    texto:
      `Hola ${nombre}!\n\n` +
      `${titulo}: pasó el plazo de respuesta y ya figuran como vencidas. A cada cliente se le avisó por correo y puede reenviarlas.\n\n` +
      `${solicitudes.map(lineaTexto).join('\n')}\n`,
    html:
      `<p>Hola ${escaparHtml(nombre)}!</p>` +
      `<p>${escaparHtml(titulo)}: pasó el plazo de respuesta y ya figuran como vencidas. ` +
      `A cada cliente se le avisó por correo y puede reenviarlas.</p>` +
      `<ul>${solicitudes.map(lineaHtml).join('')}</ul>`,
  };
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
