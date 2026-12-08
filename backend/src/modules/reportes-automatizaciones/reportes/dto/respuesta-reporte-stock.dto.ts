import type { EstadoSolicitudCotizacion } from '../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';
/** Estado del stock de un insumo en el reporte. */
export const EstadoStockReporte = {
  Normal: 'Normal',
  /** Por debajo del stock mínimo. */
  Critico: 'Critico',
  /** Sin stock. */
  Agotado: 'Agotado',
} as const;
export type EstadoStockReporte =
  (typeof EstadoStockReporte)[keyof typeof EstadoStockReporte];

export const ETIQUETAS_ESTADO_STOCK: Record<EstadoStockReporte, string> = {
  Normal: 'Normal',
  Critico: 'Crítico',
  Agotado: 'Agotado',
};

export interface InsumoDelReporte {
  id: string;
  nombre: string;
  unidad: string;
  stockActual: number;
  stockMinimo: number | null;
  stockMaximo: number | null;
  proveedor: string | null;
  estado: EstadoStockReporte;
  estadoEtiqueta: string;
}

export interface ReporteStock {
  filtros: { estado: string; proveedor: string };
  /** Si hay insumos activos registrados, más allá de los filtros. */
  hayInsumos: boolean;
  resumen: { total: number; normal: number; critico: number; agotado: number };
  insumos: InsumoDelReporte[];
}

export const ETIQUETAS_ESTADO_SDC: Record<EstadoSolicitudCotizacion, string> = {
  Enviada: 'Enviada',
  ErrorEnvio: 'Error de envío',
  Respondida: 'Respondida',
  Vencida: 'Vencida sin respuesta',
};

export interface SolicitudDelHistorial {
  id: string;
  numero: number;
  /** ISO. */
  fechaEnvio: string;
  proveedor: string;
  /** "Harina 0000 (25 kg)", uno por insumo. */
  insumos: string[];
  estado: string;
  estadoEtiqueta: string;
}

export interface HistorialCotizaciones {
  filtros: {
    proveedor: string;
    desde: string | null;
    hasta: string | null;
    estado: string;
  };
  /** Si el sistema generó alguna solicitud, más allá de los filtros. */
  haySolicitudes: boolean;
  solicitudes: SolicitudDelHistorial[];
}

export interface DetalleSolicitudCotizacion {
  id: string;
  numero: number;
  fechaEnvio: string;
  proveedor: {
    nombre: string;
    contacto: string | null;
    telefono: string | null;
  };
  emailDestino: string;
  estado: string;
  estadoEtiqueta: string;
  items: { insumo: string; cantidad: number; unidad: string }[];
  /** Dirección firmada para ver el PDF, válida por un rato; nula si no se pudo guardar. */
  urlPdf: string | null;
}

export interface OpcionProveedor {
  id: string;
  nombre: string;
  activo: boolean;
}
