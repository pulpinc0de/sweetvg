import type { CuponAplicado } from '../../../reportes-automatizaciones/automatizaciones/campana-reactivacion/cupones.service';
/** Una presentación tal como se ofrece en el mostrador. */
export interface PresentacionDelMostrador {
  id: string;
  nombre: string;
  precio: number;
  unidadesBase: number;
  /** Cuántas de esta presentación alcanzan con el stock de hoy. */
  maximo: number;
}

export interface ProductoDelMostrador {
  id: string;
  nombre: string;
  categoria: { id: string; nombre: string };
  unidadBase: string;
  unidadesDisponibles: number;
  presentaciones: PresentacionDelMostrador[];
}

export interface CatalogoDelMostrador {
  productos: ProductoDelMostrador[];
  categorias: { id: string; nombre: string }[];
}

export interface LineaDeVenta {
  modalidadId: string;
  producto: string;
  presentacion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

/** La venta calculada por el servidor, antes de confirmarla. */
export interface VentaCalculada {
  lineas: LineaDeVenta[];
  subtotal: number;
  porcentajeDescuento: number | null;
  montoDescuento: number;
  /** El cupón de la campaña usado en la venta (no se suma al descuento del mostrador). */
  cupon: CuponAplicado | null;
  total: number;
  cliente: { id: string; nombre: string } | null;
  /** Solo si se indicó lo que entregó el cliente en efectivo. */
  montoRecibido: number | null;
  vuelto: number | null;
  /** Lo que falta si lo entregado no alcanza. */
  montoFaltante: number | null;
}

/** El comprobante de una venta del mostrador o de una compra online ya pagada. */
export interface ComprobanteDeVenta {
  id: string;
  numeroVenta: number;
  fechaHora: Date;
  estado: string;
  /** `Presencial` (mostrador) u `Online` (tienda). */
  canalOrigen: string;
  /** El día y la hora que eligió el cliente para retirar una compra online; null en el mostrador. */
  fechaHoraRetiro: Date | null;
  /** Cuándo la retiró de verdad el cliente; null si todavía no (o si se retiró antes de guardarse este dato). */
  fechaHoraRetiroEfectivo: Date | null;
  /** Una compra online pagada que todavía no se retiró: se puede marcar como retirada. */
  retirable: boolean;
  /** Null es "Consumidor final". */
  cliente: { id: string; nombre: string } | null;
  atendidoPor: string | null;
  lineas: LineaDeVenta[];
  subtotal: number;
  porcentajeDescuento: number | null;
  montoDescuento: number;
  /** El cupón de la campaña usado en la venta (no se suma al descuento del mostrador). */
  cupon: CuponAplicado | null;
  motivoDescuento: string | null;
  autorizoDescuento: string | null;
  total: number;
  pago: {
    medio: string;
    montoRecibido: number | null;
    vuelto: number;
    comprobante: string | null;
  } | null;
  /** Si se puede anular y, si no, por qué. */
  anulable: boolean;
  motivoNoAnulable: string | null;
}

/** Una fila del listado de ventas. */
/** Un cobro de un pedido personalizado (seña o saldo), en el listado de Ventas. */
export interface CobroDePedidoResumen {
  id: string;
  fechaHora: Date;
  pedidoId: string;
  numeroPedido: number;
  cliente: string;
  /** `Sena` o `Saldo`. */
  concepto: string;
  conceptoEtiqueta: string;
  medioPago: string;
  monto: number;
}

export interface VentaResumen {
  id: string;
  numeroVenta: number;
  fechaHora: Date;
  cliente: string | null;
  total: number;
  medioPago: string | null;
  estado: string;
  /** `Presencial` (mostrador) u `Online` (tienda). */
  canalOrigen: string;
}
