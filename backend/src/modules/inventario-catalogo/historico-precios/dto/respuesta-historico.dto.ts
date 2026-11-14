import type { Variacion } from '../historico.calculos';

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
  /** Falso si no hay ningún precio registrado ("Todavía no hay precios registrados"). */
  hayRegistros: boolean;
  /** Falso si ningún valor empezó a regir en el período ("Sin cambios en el período"). */
  huboCambios: boolean;
}

export interface PrecioDeInsumo {
  precioUnitario: number;
  /** ISO. */
  fechaDesde: string;
  fechaHasta: string | null;
  origen: string;
  origenEtiqueta: string;
  /** Nombre y apellido, o "Sistema". */
  usuario: string;
}

export interface HistoricoInsumo extends BaseHistorico {
  insumo: { id: string; nombre: string; unidad: string };
  vigente: PrecioDeInsumo | null;
  variacion: Variacion | null;
  /** Del más reciente al más antiguo. */
  registros: PrecioDeInsumo[];
}

export interface PrecioDePresentacion {
  costoTotal: number | null;
  precioVenta: number;
  /** Margen sobre el costo, como en la ficha del producto. */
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
