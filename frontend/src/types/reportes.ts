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

// ——— Reporte de Estado de Pedidos y Capacidad ———

export type NivelCapacidad = "Normal" | "Alerta" | "Excedida" | "NoConfigurada";

export type EstadoActivoDelReporte = "PendienteDeSena" | "Senado" | "EnProduccion" | "ListoParaEntrega";

export interface ReporteCapacidad {
  porDia: { fecha: string; cantidad: number }[];
  semana: { desde: string; hasta: string; esLaActual: boolean };
  filtros: { estado: string; cliente: string; incluirTerminados: boolean };
  capacidad: {
    pedidos: number;
    capacidadMaxima: number | null;
    porcentaje: number | null;
    porcentajeAlerta: number;
    nivel: NivelCapacidad;
    mensaje: string;
  };
  pedidos: {
    id: string;
    numero: number;
    cliente: string;
    fechaEntrega: string;
    estado: string;
    estadoEtiqueta: string;
    descripcion: string;
    montoTotal: number;
  }[];
  totales: { cantidad: number; montoTotal: number };
}

/** Vacío = sin filtro. `semana` es cualquier día de la semana (vacía = la actual). */
export interface FiltrosReporteCapacidad {
  semana: string;
  estado: "" | EstadoActivoDelReporte;
  clienteId: string;
  incluirTerminados: boolean;
}

// ——— Reporte de Stock de Insumos e Historial de Solicitudes de Cotización ———

export type EstadoStockReporte = "Normal" | "Critico" | "Agotado";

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
  hayInsumos: boolean;
  resumen: { total: number; normal: number; critico: number; agotado: number };
  insumos: InsumoDelReporte[];
}

export interface FiltrosReporteStock {
  estado: "" | EstadoStockReporte;
  proveedorId: string;
}

export type EstadoSolicitudCotizacion = "Enviada" | "ErrorEnvio";

export interface SolicitudDelHistorial {
  id: string;
  numero: number;
  fechaEnvio: string;
  proveedor: string;
  insumos: string[];
  estado: EstadoSolicitudCotizacion;
  estadoEtiqueta: string;
}

export interface HistorialCotizaciones {
  filtros: { proveedor: string; desde: string | null; hasta: string | null; estado: string };
  haySolicitudes: boolean;
  solicitudes: SolicitudDelHistorial[];
}

export interface FiltrosHistorialCotizaciones {
  proveedorId: string;
  desde: string;
  hasta: string;
  estado: "" | EstadoSolicitudCotizacion;
}

export interface DetalleSolicitudCotizacion {
  id: string;
  numero: number;
  fechaEnvio: string;
  proveedor: { nombre: string; contacto: string | null; telefono: string | null };
  emailDestino: string;
  estado: EstadoSolicitudCotizacion;
  estadoEtiqueta: string;
  items: { insumo: string; cantidad: number; unidad: string }[];
  urlPdf: string | null;
}

export interface ProveedorDeReporte {
  id: string;
  nombre: string;
  activo: boolean;
}

// ——— Reporte de Rentabilidad por Producto/Categoría ———

/** Margen sobre ventas: ganancia dividida por los ingresos que tienen costo registrado. */
export interface Rentabilidad {
  unidades: number;
  ingresos: number;
  ingresosSinCosto: number;
  costo: number | null;
  ganancia: number | null;
  margen: number | null;
  costoCambio: boolean;
}

export interface PresentacionRentable extends Rentabilidad {
  modalidadId: string;
  nombre: string;
}

export interface ProductoRentable extends Rentabilidad {
  productoId: string;
  nombre: string;
  categoria: string;
  presentaciones: PresentacionRentable[];
}

export interface CategoriaRentable extends Rentabilidad {
  categoriaId: string;
  nombre: string;
  productos: number;
}

export interface ReporteRentabilidad {
  filtros: { desde: string; hasta: string; canal: string; categoria: string; producto: string };
  hayVentas: boolean;
  resumen: Rentabilidad;
  productos: ProductoRentable[];
  categorias: CategoriaRentable[];
  totalProductos: Rentabilidad;
  tortas: (Rentabilidad & { leyenda: string }) | null;
  senasRetenidas: {
    total: number;
    pedidos: { pedido: string; cliente: string; fecha: string; monto: number }[];
  } | null;
}

export interface FiltrosReporteRentabilidad {
  desde: string;
  hasta: string;
  canal: "" | CanalReporte;
  categoriaId: string;
  productoId: string;
}

export interface ProductoDeReporte {
  id: string;
  nombre: string;
  categoriaId: string;
}

// ——— Reporte de Efectividad de Campaña de Reactivación ———

export interface EfectividadCampana {
  contactados: number;
  reactivados: number;
  noRespondieron: number;
  enSeguimiento: number;
  tasaReactivacion: number | null;
  ventasAtribuidas: number;
  usaronCupon: number;
  ventasConCupon: number;
  descuentoOtorgado: number;
}

/** Cómo le fue a un porcentaje del cupón dentro de un grupo (lo calcula el servidor). */
export interface ComparacionDePorcentaje {
  porcentaje: number;
  /** "principal", "de prueba" o nulo si ya no se usa. */
  papel: string | null;
  contactados: number;
  usaronCupon: number;
  tasaUso: number | null;
  ventasConCupon: number;
  descuentoOtorgado: number;
  costoVendido: number;
  costoIncompleto: boolean;
  ganancia: number;
  gananciaPorContactado: number | null;
}

export interface ComparacionDeGrupo {
  segmento: "SinCompras" | "Ocasional" | "Frecuente";
  etiqueta: string;
  porcentajes: ComparacionDePorcentaje[];
  recomendacion: { porcentaje: number; cambiaElPrincipal: boolean; mensaje: string } | null;
  aviso: string | null;
}

export interface ReporteCampana {
  filtros: { desde: string; hasta: string; ejecucion: string };
  hayEjecuciones: boolean;
  ejecuciones: { id: string; fechaEjecucion: string; umbralAplicadoDias: number }[];
  diasSeguimiento: number;
  resumen: EfectividadCampana;
  porSegmento: { segmento: string; etiqueta: string; efectividad: EfectividadCampana }[];
  cupones: ComparacionDeGrupo[];
  minimoParaRecomendar: number;
  contactos: {
    cliente: string;
    segmento: string;
    segmentoEtiqueta: string;
    fechaContacto: string;
    estado: string;
    estadoEtiqueta: string;
    fechaReactivacion: string | null;
    montoReactivacion: number | null;
    /** Nulo en los contactos anteriores al cupón. */
    cupon: {
      codigo: string;
      porcentaje: number;
      numeroVenta: number | null;
      descuento: number | null;
    } | null;
  }[];
}

export interface FiltrosReporteCampana {
  desde: string;
  hasta: string;
  ejecucionId: string;
}

export interface VentasDelInicio {
  desde: string;
  hasta: string;
  total: number;
  cantidad: number;
  totalAnterior: number;
  /** En porcentaje; nulo si en el período anterior no hubo ventas. */
  variacion: number | null;
  evolucion: { desde: string; etiqueta: string; cantidad: number; total: number }[];
}

export interface ResultadoDelPeriodo {
  vendido: number;
  sinCosto: number;
  costo: number;
  ganancia: number;
  margen: number | null;
  /** Nulo al ver solo una parte: las compras no se pueden repartir. */
  comprasInsumos: number | null;
}

export interface MesDeRentabilidad extends ResultadoDelPeriodo {
  mes: string;
  etiqueta: string;
}

export interface EvolucionRentabilidad {
  meses: MesDeRentabilidad[];
  total: ResultadoDelPeriodo;
  avisoTortas: string | null;
}
