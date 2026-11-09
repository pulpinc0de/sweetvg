import type { DiaDeRetiro } from '../retiro.calculos';

/** Los días y horas en que se puede retirar. */
export interface HorariosDeRetiro {
  dias: DiaDeRetiro[];
}

export interface CompraIniciada {
  ventaId: string;
  numeroVenta: number;
  /** Dirección del checkout de la billetera virtual, a la que hay que enviar al cliente. */
  urlPago: string;
}

export interface ItemCompra {
  nombre: string;
  presentacion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

/** Comprobante y estado de una compra. Todo lo calcula el servidor. */
export interface CompraVista {
  id: string;
  numeroVenta: number;
  /** `PendienteDePago` o `PagadoPendienteDeRetiro`, entre otros. */
  estado: string;
  montoTotal: number;
  fechaHora: Date;
  fechaHoraRetiro: Date | null;
  items: ItemCompra[];
  pago: { estado: string; medio: string } | null;
  /**
   * Mientras el pago espera su confirmación, hasta cuándo se la espera. Pasado ese momento sin
   * novedades, se ofrece verificar el estado o reintentar.
   */
  confirmacionPendienteHasta: Date | null;
}
