import type { ConfigService } from '@nestjs/config';
import type { Configuracion } from '../src/config/configuracion';
import {
  MercadoPagoService,
  type CobroCreado,
  type DatosDeCobro,
  type OrdenExterna,
} from '../src/integraciones/mercadopago/mercadopago.service';

/**
 * MercadoPago simulado para las pruebas de punta a punta: no sale a internet. Cada cobro abre una
 * orden pendiente y la prueba "paga" esa orden con `pagar`. Conserva la verificación de firma real
 * del webhook (que es lo que impide que cualquiera confirme un pago).
 */
export class MercadoPagoSimulado extends MercadoPagoService {
  cobros: DatosDeCobro[] = [];
  ordenes = new Map<string, OrdenExterna>();
  ultimaOrden = '';

  constructor(secretoDelWebhook: string) {
    super({
      get: () => ({
        mercadoPago: {
          accessToken: 'token',
          webhookSecret: secretoDelWebhook,
        },
      }),
    } as unknown as ConfigService<{ app: Configuracion }, true>);
  }

  override crearCobro(datos: DatosDeCobro): Promise<CobroCreado> {
    this.cobros.push(datos);
    this.ultimaOrden = `ord-${datos.referenciaExterna}-${this.cobros.length}`;
    this.ordenes.set(this.ultimaOrden, {
      id: this.ultimaOrden,
      estado: 'pendiente',
      montoPagado: 0,
      referenciaExterna: datos.referenciaExterna,
    });
    return Promise.resolve({
      idOrden: this.ultimaOrden,
      urlPago: `https://mercadopago.example/checkout?order_id=${this.ultimaOrden}`,
    });
  }

  override obtenerOrden(id: string): Promise<OrdenExterna> {
    const orden = this.ordenes.get(id);
    return orden
      ? Promise.resolve(orden)
      : Promise.reject(new Error(`orden ${id} desconocida`));
  }

  override cancelarOrden(id: string): Promise<void> {
    const orden = this.ordenes.get(id);
    if (orden?.estado === 'pendiente') {
      this.ordenes.set(id, { ...orden, estado: 'rechazado' });
    }
    return Promise.resolve();
  }

  /** El cliente paga en MercadoPago: la orden pasa a aprobada por lo cobrado. */
  pagar(idOrden: string, monto: number): void {
    const orden = this.ordenes.get(idOrden);
    if (!orden) throw new Error(`orden ${idOrden} desconocida`);
    this.ordenes.set(idOrden, {
      ...orden,
      estado: 'aprobado',
      montoPagado: monto,
    });
  }

  /** Lo que se cobró en una orden (la suma de sus ítems). */
  montoDe(idOrden: string): number {
    const cobro = this.cobros.find(
      (c, i) => `ord-${c.referenciaExterna}-${i + 1}` === idOrden,
    );
    return (cobro?.items ?? []).reduce(
      (suma, item) => suma + item.precioUnitario * item.cantidad,
      0,
    );
  }
}
