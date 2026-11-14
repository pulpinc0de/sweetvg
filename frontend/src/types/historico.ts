/** Consultar Histórico de Precios (UC-58). Todos los cálculos los hace el servidor. */

export interface Variacion {
  inicial: number;
  final: number;
  diferencia: number;
  porcentaje: number | null;
}

export interface InsumoParaHistorico {
  id: string;
  nombre: string;
  unidad: string;
  activo: boolean;
}

export interface ProductoParaHistorico {
  id: string;
  nombre: string;
  activo: boolean;
  presentaciones: { id: string; nombre: string; activo: boolean }[];
}

interface BaseHistorico {
  periodo: { desde: string; hasta: string };
  hayRegistros: boolean;
  huboCambios: boolean;
}

export interface PrecioDeInsumo {
  precioUnitario: number;
  fechaDesde: string;
  fechaHasta: string | null;
  origen: string;
  origenEtiqueta: string;
  usuario: string;
}

export interface HistoricoInsumo extends BaseHistorico {
  insumo: { id: string; nombre: string; unidad: string };
  vigente: PrecioDeInsumo | null;
  variacion: Variacion | null;
  registros: PrecioDeInsumo[];
}

export interface PrecioDePresentacion {
  costoTotal: number | null;
  precioVenta: number;
  margen: number | null;
  fechaDesde: string;
  fechaHasta: string | null;
  motivo: string;
  motivoEtiqueta: string;
  usuario: string;
}

export interface HistoricoPresentacion extends BaseHistorico {
  presentacion: { id: string; nombre: string; producto: string };
  vigente: PrecioDePresentacion | null;
  variacionPrecio: Variacion | null;
  variacionCosto: Variacion | null;
  registros: PrecioDePresentacion[];
}

/** Qué se está consultando. */
export type Elegido = { tipo: "insumo"; id: string } | { tipo: "presentacion"; id: string };
