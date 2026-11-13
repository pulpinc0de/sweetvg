import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '@sendgrid/mail';
import { ErrorDeNegocio } from '../../common/errores/excepciones';
import type { Configuracion } from '../../config/configuracion';
import { aplicarMarco } from './marco';

/** Un archivo que viaja con el correo (por ejemplo, el PDF de una solicitud de cotización). */
export interface AdjuntoCorreo {
  nombre: string;
  tipoContenido: string;
  contenido: Buffer;
}

export interface MensajeCorreo {
  para: string;
  asunto: string;
  texto: string;
  /** Solo el cuerpo propio del correo: el servicio lo pone dentro del marco común. */
  html: string;
  adjuntos?: AdjuntoCorreo[];
}

/**
 * Único punto de salida de correos del sistema. Ningún módulo habla directo con SendGrid.
 * Sin `SENDGRID_API_KEY` y fuera de producción, el correo se muestra en la consola.
 */
@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);
  private readonly cliente?: MailService;
  private readonly remitente: string;
  private readonly esProduccion: boolean;

  constructor(config: ConfigService<{ app: Configuracion }, true>) {
    const app = config.get('app', { infer: true });
    this.remitente = app.correo.remitente;
    this.esProduccion = app.entorno === 'production';
    if (app.correo.apiKey) {
      this.cliente = new MailService();
      this.cliente.setApiKey(app.correo.apiKey);
    }
  }

  async enviar(mensaje: MensajeCorreo): Promise<void> {
    if (!this.cliente) {
      if (this.esProduccion) throw servicioNoDisponible();
      this.logger.warn(
        `Sin SENDGRID_API_KEY: el correo no se envía, se muestra acá.\n` +
          `Para: ${mensaje.para}\nAsunto: ${mensaje.asunto}\n${mensaje.texto}` +
          (mensaje.adjuntos?.length
            ? `\nAdjuntos: ${mensaje.adjuntos.map((a) => a.nombre).join(', ')}`
            : ''),
      );
      return;
    }
    try {
      await this.cliente.send({
        to: mensaje.para,
        from: this.remitente,
        subject: mensaje.asunto,
        text: mensaje.texto,
        html: aplicarMarco(mensaje.asunto, mensaje.html),
        attachments: mensaje.adjuntos?.map((adjunto) => ({
          filename: adjunto.nombre,
          type: adjunto.tipoContenido,
          content: adjunto.contenido.toString('base64'),
          disposition: 'attachment',
        })),
      });
    } catch (error) {
      // Se registra el motivo que informa SendGrid (por ejemplo, remitente sin verificar), nunca el contenido.
      this.logger.error(
        `No se pudo enviar un correo: ${describirError(error)}`,
      );
      throw servicioNoDisponible();
    }
  }
}

/** Texto del error de SendGrid más los motivos que detalla en su respuesta, si los trae. */
function describirError(error: unknown): string {
  const base = error instanceof Error ? error.message : 'error desconocido';
  const respuesta = (
    error as {
      response?: { body?: { errors?: { message?: string }[] } };
    } | null
  )?.response;
  const motivos = respuesta?.body?.errors
    ?.map((detalle) => detalle.message)
    .filter(Boolean)
    .join(' | ');
  return motivos ? `${base} (${motivos})` : base;
}

function servicioNoDisponible(): ErrorDeNegocio {
  return new ErrorDeNegocio(
    'No pudimos enviar el correo en este momento. Intentá de nuevo en unos minutos.',
    503,
    'SERVICIO_NO_DISPONIBLE',
  );
}
