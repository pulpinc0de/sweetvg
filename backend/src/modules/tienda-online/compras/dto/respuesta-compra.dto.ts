import type { DiaDeRetiro } from '../retiro.calculos';

/** Los días y horas en que se puede retirar. */
export interface HorariosDeRetiro {
  /** El día de hoy (`AAAA-MM-DD`) según el servidor, para que el calendario lo marque. */
  hoy: string;
  dias: DiaDeRetiro[];
}

/** El cupón de la campaña que el cliente puede usar en su compra, con lo que descontaría hoy. */
export interface CuponDeLaCompra {
  cupon: {
    codigo: string;
    porcentaje: number;
    /** "tortas" o "toda la vidriera". */
    vale: string;
    /** ISO. */
    vence: string;
    /** Por ejemplo, "15% de descuento en tortas, hasta el lunes, 14 de diciembre de 2026". */
    descripcion: string;
  } | null;
  /** El total del carrito sin el cupón. */
  total: number;
  /** Lo que descontaría el cupón en el carrito de hoy. */
  montoDescuento: number;
  totalConCupon: number;
  /** Por qué el cupón no descuenta nada en este carrito; nulo si descuenta. */
  aviso: string | null;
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
  /** Lo que descontó el cupón de la campaña (`montoTotal` ya lo tiene descontado); nulo sin cupón. */
  descuentoCupon: number | null;
  fechaHora: Date;
  fechaHoraRetiro: Date | null;
  /** Cuándo la retiró de verdad; null si todavía no (o si se retiró antes de guardarse este dato). */
  fechaHoraRetiroEfectivo: Date | null;
  items: ItemCompra[];
  pago: { estado: string; medio: string } | null;
  /**
   * Mientras el pago espera su confirmación, hasta cuándo se la espera (según los minutos de
   * espera de la configuración).
   */
  confirmacionPendienteHasta: Date | null;
  /**
   * Verdadero mientras se espera la confirmación del pago dentro del plazo. Pasado el plazo sin
   * novedades es falso y se ofrece verificar el estado o reintentar.
   */
  esperandoConfirmacion: boolean;
}

/** Un pago de lo que ya se retiró: en un pedido, la seña o el saldo. */
export interface PagoDelHistorial {
  /** Por ejemplo "Seña" o "Saldo". */
  concepto: string;
  medio: string;
  monto: number;
}

/** Algo que el cliente ya retiró: una compra de vidriera o un pedido personalizado entregado. */
export interface CompraDelHistorial {
  /** `Compra` (productos de vidriera) o `Pedido` (torta o mesa dulce personalizada). */
  origen: 'Compra' | 'Pedido';
  id: string;
  /** El número de la compra o del pedido. */
  numero: number;
  /** Cuándo se compró. */
  fechaHora: Date;
  /** El día y la hora de retiro que eligió el cliente. */
  fechaHoraRetiro: Date | null;
  /** Cuándo lo retiró de verdad; null en las retiradas antes de guardarse este dato. */
  fechaHoraRetiroEfectivo: Date | null;
  tipo: string;
  /** Qué se compró, en una línea (por ejemplo `2 × Torta de chocolate (Entera)`). */
  resumen: string;
  montoTotal: number;
  /** En un pedido, la seña y el saldo con su medio de pago; en una compra, vacío (se pagó entera online). */
  pagos: PagoDelHistorial[];
}

/** Una compra ya pagada que espera que el cliente la retire. */
export interface CompraPendienteDeRetiro {
  id: string;
  numeroVenta: number;
  /** Cuándo se compró. */
  fechaHora: Date;
  fechaHoraRetiro: Date | null;
  montoTotal: number;
}
