import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorDeNegocio } from '../../common/errores/excepciones';
import type { Configuracion } from '../../config/configuracion';

const URL_API = 'https://api.mercadopago.com';
const ESPERA_MAXIMA_MS = 10_000;

export interface ItemDeCobro {
  titulo: string;
  cantidad: number;
  precioUnitario: number;
}

export interface DatosDeCobro {
  /** Identifica el cobro en nuestro sistema: MercadoPago lo devuelve en cada notificación. */
  referenciaExterna: string;
  items: ItemDeCobro[];
  /** A dónde vuelve el cliente después de pagar. */
  urlRetorno: string;
}

/** Estados de un pago de MercadoPago que al sistema le importan. */
export type EstadoPagoExterno = 'aprobado' | 'rechazado' | 'pendiente';

export interface PagoExterno {
  id: string;
  estado: EstadoPagoExterno;
  monto: number;
  referenciaExterna: string | null;
}

export interface DatosDeNotificacion {
  /** Cabecera `x-signature`. */
  firma?: string;
  /** Cabecera `x-request-id`. */
  idPedido?: string;
  /** Identificador del recurso que informa la notificación (`data.id`). */
  idDato?: string;
}

const servicioNoDisponible = (mensaje: string) =>
  new ErrorDeNegocio(mensaje, 503, 'SERVICIO_NO_DISPONIBLE');

function estadoExterno(estado: string | undefined): EstadoPagoExterno {
  if (estado === 'approved') return 'aprobado';
  if (estado === 'rejected' || estado === 'cancelled') return 'rechazado';
  return 'pendiente';
}

/**
 * Único punto de contacto con MercadoPago: genera el cobro (Checkout Pro), consulta pagos y
 * verifica la firma de las notificaciones. Ningún otro módulo habla con MercadoPago.
 */
@Injectable()
export class MercadoPagoService {
  private readonly logger = new Logger(MercadoPagoService.name);
  private readonly accessToken?: string;
  private readonly secretoWebhook?: string;
  private readonly urlPublicaApi?: string;

  constructor(config: ConfigService<{ app: Configuracion }, true>) {
    const { mercadoPago } = config.get('app', { infer: true });
    this.accessToken = mercadoPago.accessToken;
    this.secretoWebhook = mercadoPago.webhookSecret;
    this.urlPublicaApi = mercadoPago.urlPublicaApi;
  }

  /** Crea el cobro y devuelve la dirección del checkout a la que hay que enviar al cliente. */
  async crearCobro(datos: DatosDeCobro): Promise<{ urlPago: string }> {
    const retorno = datos.urlRetorno;
    const cuerpo = {
      items: datos.items.map((item, indice) => ({
        id: String(indice + 1),
        title: item.titulo,
        quantity: item.cantidad,
        unit_price: item.precioUnitario,
        currency_id: 'ARS',
      })),
      external_reference: datos.referenciaExterna,
      back_urls: { success: retorno, failure: retorno, pending: retorno },
      // MercadoPago solo acepta volver solo al sitio con direcciones https.
      ...(retorno.startsWith('https://') ? { auto_return: 'approved' } : {}),
      ...(this.urlPublicaApi
        ? { notification_url: `${this.urlPublicaApi}/api/pagos-online/webhook` }
        : {}),
    };

    const respuesta = await this.llamar<{ init_point?: string }>(
      'POST',
      '/checkout/preferences',
      cuerpo,
    );
    if (!respuesta.init_point) {
      this.logger.error('MercadoPago respondió sin la dirección de pago.');
      throw servicioNoDisponible(
        'No pudimos iniciar el pago. Intentá de nuevo en unos minutos.',
      );
    }
    return { urlPago: respuesta.init_point };
  }

  /** Consulta un pago directamente a MercadoPago: es la fuente de verdad, no lo que dice la notificación. */
  async obtenerPago(idPago: string): Promise<PagoExterno> {
    const pago = await this.llamar<DatosDePago>(
      'GET',
      `/v1/payments/${encodeURIComponent(idPago)}`,
    );
    return aPagoExterno(pago);
  }

  /** Los pagos hechos para un cobro nuestro, para verificar su estado sin esperar la notificación. */
  async buscarPagosPorReferencia(referencia: string): Promise<PagoExterno[]> {
    const respuesta = await this.llamar<{ results?: DatosDePago[] }>(
      'GET',
      `/v1/payments/search?external_reference=${encodeURIComponent(referencia)}`,
    );
    return (respuesta.results ?? []).map(aPagoExterno);
  }

  /**
   * Verifica que la notificación la envió MercadoPago: la firma es un HMAC-SHA256, con la clave
   * secreta compartida, del texto `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`.
   */
  verificarFirma({ firma, idPedido, idDato }: DatosDeNotificacion): boolean {
    if (!this.secretoWebhook || !firma) return false;

    const partes = new Map(
      firma.split(',').map((parte) => {
        const [clave, ...valor] = parte.trim().split('=');
        return [clave, valor.join('=')] as const;
      }),
    );
    const ts = partes.get('ts');
    const recibida = partes.get('v1');
    if (!ts || !recibida) return false;

    // Los pares que no vienen en la notificación se omiten del texto firmado.
    const texto =
      (idDato ? `id:${idDato.toLowerCase()};` : '') +
      (idPedido ? `request-id:${idPedido};` : '') +
      `ts:${ts};`;
    const esperada = createHmac('sha256', this.secretoWebhook)
      .update(texto)
      .digest('hex');

    const a = Buffer.from(esperada);
    const b = Buffer.from(recibida);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  private async llamar<T>(
    metodo: 'GET' | 'POST',
    ruta: string,
    cuerpo?: unknown,
  ): Promise<T> {
    if (!this.accessToken) {
      throw servicioNoDisponible(
        'El pago online no está disponible en este momento.',
      );
    }
    let respuesta: Response;
    try {
      respuesta = await fetch(`${URL_API}${ruta}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
        },
        // Un pedido de lectura (GET) no lleva cuerpo.
        ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
        signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
      });
    } catch (error) {
      this.logger.error(
        `No se pudo comunicar con MercadoPago: ${error instanceof Error ? error.message : 'error desconocido'}`,
      );
      throw servicioNoDisponible(
        'No pudimos comunicarnos con MercadoPago. Intentá de nuevo en unos minutos.',
      );
    }
    if (!respuesta.ok) {
      // El detalle va al registro del servidor; al cliente solo le decimos que reintente.
      this.logger.error(
        `MercadoPago respondió ${respuesta.status} a ${metodo} ${ruta.split('?')[0]}: ${await respuesta.text().catch(() => '')}`,
      );
      throw servicioNoDisponible(
        'No pudimos procesar el pago en este momento. Intentá de nuevo en unos minutos.',
      );
    }
    return (await respuesta.json()) as T;
  }
}

interface DatosDePago {
  id: number | string;
  status?: string;
  transaction_amount?: number;
  external_reference?: string | null;
}

function aPagoExterno(pago: DatosDePago): PagoExterno {
  return {
    id: String(pago.id),
    estado: estadoExterno(pago.status),
    monto: Number(pago.transaction_amount ?? 0),
    referenciaExterna: pago.external_reference ?? null,
  };
}
