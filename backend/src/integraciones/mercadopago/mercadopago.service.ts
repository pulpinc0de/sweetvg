import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorDeNegocio } from '../../common/errores/excepciones';
import { multiplicarMonto, sumarMontos } from '../../common/utils/dinero';
import type { Configuracion } from '../../config/configuracion';

const URL_API = 'https://api.mercadopago.com';
const ESPERA_MAXIMA_MS = 10_000;

export interface ItemDeCobro {
  titulo: string;
  cantidad: number;
  precioUnitario: number;
}

export interface DatosDeCobro {
  /** Identifica el cobro en nuestro sistema: MercadoPago lo devuelve con la orden. */
  referenciaExterna: string;
  items: ItemDeCobro[];
  /** A dónde vuelve el cliente después de pagar. */
  urlRetorno: string;
  /**
   * A dónde vuelve el cliente si deja el pago sin completar (botón "volver al sitio" del
   * checkout). Si no se indica, vuelve a `urlRetorno`.
   */
  urlSinPago?: string;
  /** Correo del cliente, para que MercadoPago lo identifique. */
  emailComprador?: string | null;
}

/** La orden que se creó en MercadoPago. */
export interface CobroCreado {
  /** Identificador de la orden en MercadoPago. */
  idOrden: string;
  /** Dirección del checkout a la que hay que enviar al cliente. */
  urlPago: string;
}

/** Cómo está una orden, en los términos que le importan al sistema. */
export type EstadoOrdenExterna = 'aprobado' | 'rechazado' | 'pendiente';

export interface OrdenExterna {
  id: string;
  estado: EstadoOrdenExterna;
  /** Lo que MercadoPago acreditó (cero si todavía no se pagó nada). */
  montoPagado: number;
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

/** `processed` es la orden totalmente pagada; `failed`, `canceled` y `expired` ya no se van a pagar. */
function estadoDeOrden(estado: string | undefined): EstadoOrdenExterna {
  if (estado === 'processed') return 'aprobado';
  if (estado === 'failed' || estado === 'canceled' || estado === 'expired') {
    return 'rechazado';
  }
  return 'pendiente';
}

/**
 * Único punto de contacto con MercadoPago (API de Orders, Checkout Pro): crea y consulta
 * órdenes, las cancela y verifica la firma de las notificaciones. Ningún otro módulo habla
 * con MercadoPago.
 */
@Injectable()
export class MercadoPagoService {
  private readonly logger = new Logger(MercadoPagoService.name);
  private readonly accessToken?: string;
  private readonly secretoWebhook?: string;

  constructor(config: ConfigService<{ app: Configuracion }, true>) {
    const { mercadoPago } = config.get('app', { infer: true });
    this.accessToken = mercadoPago.accessToken;
    this.secretoWebhook = mercadoPago.webhookSecret;
  }

  /** Crea la orden y devuelve su identificador y la dirección del checkout. */
  async crearCobro(datos: DatosDeCobro): Promise<CobroCreado> {
    const retorno = datos.urlRetorno;
    const total = sumarMontos(
      datos.items.map((i) => multiplicarMonto(i.precioUnitario, i.cantidad)),
    );
    const cuerpo = {
      type: 'online',
      processing_mode: 'manual',
      // MercadoPago exige que el total sea exactamente la suma de los productos.
      total_amount: total.toFixed(2),
      external_reference: datos.referenciaExterna,
      description: 'Compra en SweetVG',
      ...(datos.emailComprador
        ? { payer: { email: datos.emailComprador } }
        : {}),
      config: {
        online: {
          success_url: retorno,
          failure_url: datos.urlSinPago ?? retorno,
          pending_url: retorno,
          // Volver solo al sitio después de pagar requiere una dirección https.
          ...(retorno.startsWith('https://')
            ? { auto_return: 'approved' }
            : {}),
        },
      },
      items: datos.items.map((item) => ({
        title: item.titulo,
        quantity: item.cantidad,
        unit_price: item.precioUnitario.toFixed(2),
      })),
    };

    const orden = await this.llamar<{ id?: string; checkout_url?: string }>(
      'POST',
      '/v1/orders',
      cuerpo,
    );
    if (!orden.id || !orden.checkout_url) {
      this.logger.error(
        'MercadoPago respondió sin el identificador o la dirección de pago.',
      );
      throw servicioNoDisponible(
        'No pudimos iniciar el pago. Intentá de nuevo en unos minutos.',
      );
    }
    return { idOrden: orden.id, urlPago: orden.checkout_url };
  }

  /** Consulta una orden directamente a MercadoPago: es la fuente de verdad, no lo que diga una notificación. */
  async obtenerOrden(idOrden: string): Promise<OrdenExterna> {
    const orden = await this.llamar<DatosDeOrden>(
      'GET',
      `/v1/orders/${encodeURIComponent(idOrden)}`,
    );
    return {
      id: orden.id,
      estado: estadoDeOrden(orden.status),
      montoPagado: Number(orden.total_paid_amount ?? 0),
      referenciaExterna: orden.external_reference ?? null,
    };
  }

  /**
   * Cancela una orden que quedó abierta (por ejemplo, cuando el cliente vuelve a intentar el
   * pago), para que no se pueda pagar dos veces. Si no se puede cancelar no es grave: queda
   * registrado y se sigue.
   */
  async cancelarOrden(idOrden: string): Promise<void> {
    try {
      await this.llamar(
        'POST',
        `/v1/orders/${encodeURIComponent(idOrden)}/cancel`,
      );
    } catch {
      this.logger.warn(
        `No se pudo cancelar la orden ${idOrden} de MercadoPago (puede que ya no esté abierta).`,
      );
    }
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
          // Cada pedido de escritura lleva una clave única para que un reintento no duplique la orden.
          ...(metodo === 'POST' ? { 'X-Idempotency-Key': randomUUID() } : {}),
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
        `MercadoPago respondió ${respuesta.status} a ${metodo} ${ruta}: ${await respuesta.text().catch(() => '')}`,
      );
      throw servicioNoDisponible(
        'No pudimos procesar el pago en este momento. Intentá de nuevo en unos minutos.',
      );
    }
    return (await respuesta.json()) as T;
  }
}

interface DatosDeOrden {
  id: string;
  status?: string;
  total_paid_amount?: string | number;
  external_reference?: string | null;
}
