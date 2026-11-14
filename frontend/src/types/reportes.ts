/** Lo que devuelve la API de reportes. Todos los cálculos los hace el servidor. */

export type CanalReporte = "Mostrador" | "TiendaOnline" | "PedidoPersonalizado";

export interface Totales {
  cantidad: number;
  total: number;
  ticketPromedio: number;
}

export interface ParticipacionCanal extends Totales {
  canal: CanalReporte;
  etiqueta: string;
  porcentaje: number;
}

export interface ProductoVendido {
  descripcion: string;
  cantidad: number;
  monto: number;
}

export interface PuntoDeEvolucion {
  desde: string;
  etiqueta: string;
  cantidad: number;
  total: number;
}

export interface TransaccionDelDetalle {
  comprobante: string;
  hora: string;
  cliente: string;
  medioPago: string;
  monto: number;
}

export interface DiaDelDetalle extends Totales {
  fecha: string;
  transacciones: TransaccionDelDetalle[];
}

export interface CanalDelDetalle extends ParticipacionCanal {
  dias: DiaDelDetalle[];
}

export interface ReporteVentas {
  filtros: { desde: string; hasta: string; canal: string; categoria: string; cliente: string };
  resumen: Totales;
  porCanal: ParticipacionCanal[];
  masVendidosPorUnidades: ProductoVendido[];
  masVendidosPorMonto: ProductoVendido[];
  agrupacion: "dia" | "semana";
  evolucion: PuntoDeEvolucion[];
  detalle: CanalDelDetalle[];
}

/** Lo que elige el Administrador. Vacío = sin filtro (las fechas vacías son el mes en curso). */
export interface FiltrosReporteVentas {
  desde: string;
  hasta: string;
  canal: "" | CanalReporte;
  categoriaId: string;
  clienteId: string;
}

export interface CategoriaDeReporte {
  id: string;
  nombre: string;
}
