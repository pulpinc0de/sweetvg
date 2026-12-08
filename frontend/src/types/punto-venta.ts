import type { MedioPresencial } from "./pedidos-presenciales";

export interface PresentacionDelMostrador {
  id: string;
  nombre: string;
  precio: number;
  unidadesBase: number;
  /** Cuántas alcanzan con el stock de hoy (lo calcula el servidor). */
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

export interface ItemDeVenta {
  modalidadId: string;
  cantidad: number;
}

/** Lo que se manda para calcular o registrar una venta. */
export interface DatosDeVenta {
  items: ItemDeVenta[];
  clienteId?: string;
  porcentajeDescuento?: number;
  motivoDescuento?: string;
  /** El código del cupón de la campaña de reactivación que trae el cliente. */
  codigoCupon?: string;
}

/** El cupón de la campaña usado en una venta (no se suma al descuento del mostrador). */
export interface CuponAplicado {
  codigo: string;
  porcentaje: number;
  /** "tortas" o "toda la vidriera". */
  vale: string;
  monto: number;
}

export interface LineaDeVenta {
  modalidadId: string;
  producto: string;
  presentacion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface VentaCalculada {
  lineas: LineaDeVenta[];
  subtotal: number;
  porcentajeDescuento: number | null;
  montoDescuento: number;
  cupon: CuponAplicado | null;
  total: number;
  cliente: { id: string; nombre: string } | null;
  montoRecibido: number | null;
  vuelto: number | null;
  montoFaltante: number | null;
}

export interface DatosDeRegistroDeVenta extends DatosDeVenta {
  totalInformado: number;
  cobro: { medioPago: MedioPresencial; montoRecibido?: number; comprobante?: string };
}

/** Las del mostrador (Activa, Anulada) y las de una compra online ya pagada. */
export type EstadoVenta = "Activa" | "Anulada" | "PagadoPendienteDeRetiro" | "Retirada";

/** `Presencial` es el mostrador; `Online`, la tienda. */
export type CanalVenta = "Presencial" | "Online";

export interface ComprobanteDeVenta {
  id: string;
  numeroVenta: number;
  fechaHora: string;
  estado: EstadoVenta;
  canalOrigen: CanalVenta;
  /** El día y la hora que eligió el cliente para retirar una compra online; null en el mostrador. */
  fechaHoraRetiro: string | null;
  /** Cuándo la retiró de verdad (momento `ISO`); null si todavía no o si se retiró antes de guardarse este dato. */
  fechaHoraRetiroEfectivo: string | null;
  /** Una compra online pagada que todavía no se retiró. */
  retirable: boolean;
  /** Null es "Consumidor final". */
  cliente: { id: string; nombre: string } | null;
  atendidoPor: string | null;
  lineas: LineaDeVenta[];
  subtotal: number;
  porcentajeDescuento: number | null;
  montoDescuento: number;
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
  anulable: boolean;
  motivoNoAnulable: string | null;
}

export interface VentaResumen {
  id: string;
  numeroVenta: number;
  fechaHora: string;
  cliente: string | null;
  total: number;
  medioPago: string | null;
  estado: EstadoVenta;
  canalOrigen: CanalVenta;
}

/** Un cobro de un pedido personalizado (seña o saldo), en Ventas. */
export interface CobroDePedidoResumen {
  id: string;
  fechaHora: string;
  pedidoId: string;
  numeroPedido: number;
  cliente: string;
  concepto: "Sena" | "Saldo";
  conceptoEtiqueta: string;
  medioPago: string;
  monto: number;
}

export interface FiltrosDeCobros {
  numero: string;
  cliente: string;
  desde: string;
  hasta: string;
  concepto: "" | "Sena" | "Saldo";
  pagina: number;
}

export interface FiltrosDeVentas {
  numero: string;
  cliente: string;
  desde: string;
  hasta: string;
  estado: "" | EstadoVenta;
  canal: "" | CanalVenta;
  pagina: number;
}

export interface ResumenDeCaja {
  fecha: string;
  desde: string | null;
  totalEfectivo: number;
  totalTransferencia: number;
  totalQR: number;
  totalDescuentos: number;
  totalGeneral: number;
  conceptos: { nombre: string; cantidad: number; monto: number }[];
  cantidadCobros: number;
  totalOnline: number;
}

export interface CierreRegistrado extends ResumenDeCaja {
  id: string;
  hora: string;
  realizadoPor: string;
}

export type EstadoDeLaCaja =
  | { cerrado: false; resumen: ResumenDeCaja }
  | { cerrado: true; cierre: CierreRegistrado };
