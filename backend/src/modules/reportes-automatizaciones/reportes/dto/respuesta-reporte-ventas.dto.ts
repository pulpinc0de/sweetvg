export const CanalReporte = {
  Mostrador: 'Mostrador',
  TiendaOnline: 'TiendaOnline',
  PedidoPersonalizado: 'PedidoPersonalizado',
} as const;
export type CanalReporte = (typeof CanalReporte)[keyof typeof CanalReporte];

export const ETIQUETAS_CANAL_REPORTE: Record<CanalReporte, string> = {
  Mostrador: 'Mostrador',
  TiendaOnline: 'Tienda online',
  PedidoPersonalizado: 'Pedidos personalizados',
};

/** Totales de un grupo: un canal, un día o todo el período. */
export interface Totales {
  cantidad: number;
  total: number;
  /** Total dividido la cantidad de transacciones; 0 si no hubo. */
  ticketPromedio: number;
}

export interface ParticipacionCanal extends Totales {
  canal: CanalReporte;
  etiqueta: string;
  /** Porcentaje del total recaudado, con un decimal. */
  porcentaje: number;
}

export interface ProductoVendido {
  /** "Chocotorta — Porción" o "Torta personalizada". */
  descripcion: string;
  cantidad: number;
  monto: number;
}

export interface PuntoDeEvolucion {
  /** `AAAA-MM-DD`: el día, o el lunes de la semana. */
  desde: string;
  /** "03/11" o "Semana del 02/11". */
  etiqueta: string;
  cantidad: number;
  total: number;
}

/** Una transacción en el detalle con corte de control. */
export interface TransaccionDelDetalle {
  /** "Venta N° 41" o "Pedido N° 15". */
  comprobante: string;
  /** `HH:mm`. */
  hora: string;
  cliente: string;
  medioPago: string;
  monto: number;
}

export interface DiaDelDetalle extends Totales {
  /** `AAAA-MM-DD`. */
  fecha: string;
  transacciones: TransaccionDelDetalle[];
}

/** Primer corte: el canal; segundo corte: el día. */
export interface CanalDelDetalle extends ParticipacionCanal {
  dias: DiaDelDetalle[];
}

export interface FiltrosAplicados {
  desde: string;
  hasta: string;
  canal: string;
  categoria: string;
  cliente: string;
}

export interface ReporteVentas {
  filtros: FiltrosAplicados;
  resumen: Totales;
  porCanal: ParticipacionCanal[];
  masVendidosPorUnidades: ProductoVendido[];
  masVendidosPorMonto: ProductoVendido[];
  /** Por día si el período tiene hasta 31 días; si no, por semana. */
  agrupacion: 'dia' | 'semana';
  evolucion: PuntoDeEvolucion[];
  detalle: CanalDelDetalle[];
}
