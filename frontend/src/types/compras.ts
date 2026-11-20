/** Lo que devuelve la API de compras. Todo lo calcula y decide el servidor. */

export interface DiaDeRetiro {
  /** Fecha `AAAA-MM-DD`. */
  fecha: string;
  /** Horas que se pueden elegir, `HH:mm`. */
  horas: string[];
  /** Horas de hoy que ya pasaron: se muestran bloqueadas. */
  horasPasadas: string[];
}

export interface HorariosDeRetiro {
  /** El día de hoy según el servidor, `AAAA-MM-DD`. */
  hoy: string;
  dias: DiaDeRetiro[];
}

export interface CompraIniciada {
  ventaId: string;
  numeroVenta: number;
  /** Dirección del checkout de la billetera virtual. */
  urlPago: string;
}

export interface ItemCompra {
  nombre: string;
  presentacion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export type EstadoVenta =
  | "PendienteDePago"
  | "PagadoPendienteDeRetiro"
  | "Retirada"
  | "Activa"
  | "Anulada";

export type EstadoPago = "PendienteConfirmacion" | "Completado" | "Rechazado";

export interface Compra {
  id: string;
  numeroVenta: number;
  estado: EstadoVenta;
  montoTotal: number;
  /** Momento `ISO`. */
  fechaHora: string;
  fechaHoraRetiro: string | null;
  /** Cuándo la retiró de verdad (momento `ISO`); null si todavía no o si se retiró antes de guardarse este dato. */
  fechaHoraRetiroEfectivo: string | null;
  items: ItemCompra[];
  pago: { estado: EstadoPago; medio: string } | null;
  confirmacionPendienteHasta: string | null;
  /** Se sigue esperando la confirmación del pago, dentro del plazo. */
  esperandoConfirmacion: boolean;
}

/** Una compra ya retirada, en el listado del historial. */
/** Un pago de un pedido ya entregado: la seña o el saldo, con su medio. */
export interface PagoDelHistorial {
  concepto: string;
  medio: string;
  monto: number;
}

/** Algo que el cliente ya retiró: una compra de vidriera o un pedido personalizado entregado. */
export interface CompraDelHistorial {
  origen: "Compra" | "Pedido";
  id: string;
  /** El número de la compra o del pedido. */
  numero: number;
  /** Cuándo se compró (momento `ISO`). */
  fechaHora: string;
  /** El día y la hora de retiro que eligió el cliente (momento `ISO`). */
  fechaHoraRetiro: string | null;
  /** Cuándo la retiró de verdad (momento `ISO`); null si todavía no o si se retiró antes de guardarse este dato. */
  fechaHoraRetiroEfectivo: string | null;
  tipo: string;
  /** Qué se compró, en una línea. */
  resumen: string;
  montoTotal: number;
  /** En un pedido, la seña y el saldo; en una compra, vacío (se pagó entera online). */
  pagos: PagoDelHistorial[];
}

export interface DatosDeRetiro {
  fecha: string;
  hora: string;
}
