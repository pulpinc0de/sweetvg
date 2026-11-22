/** El promedio de las calificaciones de un proveedor: de 1 (Bajo) a 3 (Alto), con dos decimales. */
export interface PromedioDeCalificaciones {
  despacho: number;
  precio: number;
  calidad: number;
  general: number;
  /** De cuántos encargos sale. */
  cantidad: number;
}

export type EstadoRegistro = "Activo" | "Inactivo";

// ---------- Proveedores ----------

export interface ProveedorResumen {
  id: string;
  nombre: string;
  contacto: string | null;
  email: string;
  telefono: string;
  activo: boolean;
}

/**
 * Las restricciones traen el mensaje listo para mostrar cuando una acción no está permitida,
 * o `null` si lo está: las reglas las decide siempre el servidor.
 */
export interface ProveedorFicha extends ProveedorResumen {
  observaciones: string | null;
  /** Los insumos que vende este proveedor. */
  insumos: { id: string; nombre: string; activo: boolean }[];
  /** El promedio de las calificaciones de sus encargos (de 1 a 3); null si todavía no tiene. */
  calificacion: PromedioDeCalificaciones | null;
  restricciones: {
    modificar: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
  };
}

export interface FiltrosProveedores {
  busqueda: string;
  estado: "" | EstadoRegistro;
  pagina: number;
}

export interface DatosProveedor {
  nombre: string;
  contacto: string;
  email: string;
  telefono: string;
  observaciones: string;
}

// ---------- Insumos ----------

export interface UnidadMedida {
  id: string;
  nombre: string;
  sigla: string;
}

export interface InsumoResumen {
  id: string;
  nombre: string;
  unidad: UnidadMedida;
  esPerecedero: boolean;
  /** Suma de lo que les queda a sus lotes vigentes que no vencieron. */
  stockActual: number;
  stockMinimo: number | null;
  stockMaximo: number | null;
  /** Lo calcula el servidor: rojo bajo el mínimo, amarillo cerca del mínimo. */
  semaforo: Semaforo;
  /** Los proveedores que lo venden; los dados de baja no reciben cotizaciones. */
  proveedores: { id: string; nombre: string; activo: boolean }[];
  activo: boolean;
}

export type SituacionLote = "Vigente" | "PorVencer" | "Vencido";

export interface LoteDeInsumo {
  id: string;
  fechaIngreso: string;
  fechaVencimiento: string | null;
  cantidadInicial: number;
  cantidadRestante: number;
  precioUnitarioCompra: number;
  proveedor: { id: string; nombre: string } | null;
  situacion: SituacionLote;
  /** Negativo si ya venció; `null` si no vence. */
  diasParaVencer: number | null;
}

export interface InsumoFicha extends InsumoResumen {
  descripcion: string | null;
  precioVigente: number | null;
  lotes: LoteDeInsumo[];
  /** En qué recetas se usa y cuánto, por producto y escala. */
  recetas: {
    producto: { id: string; nombre: string; activo: boolean; unidadBase: string };
    escalas: { unidadesRinde: number; esReferencia: boolean; cantidad: number; unidad: string }[];
  }[];
  restricciones: {
    modificar: string | null;
    cambiarUnidad: string | null;
    configurarUmbrales: string | null;
    darDeBaja: string | null;
    reactivar: string | null;
    registrarLote: string | null;
    registrarMovimiento: string | null;
  };
}

/** La ficha después de reactivar, con un aviso si hubo que quitarle el proveedor principal. */
export interface InsumoReactivado extends InsumoFicha {
  aviso: string | null;
}

export interface FiltrosInsumos {
  busqueda: string;
  estado: "" | EstadoRegistro;
  /** Solo los que están por debajo de su stock mínimo. */
  bajoStock: boolean;
  pagina: number;
}

/** Lo que se envía al registrar o modificar un insumo. */
export interface DatosInsumo {
  nombre: string;
  descripcion: string;
  unidadMedidaId: string;
  esPerecedero: boolean;
  /** `null` le quita el proveedor principal. */
  proveedorIds: string[];
  /** Solo en el alta; en la ficha se configuran aparte. */
  stockMinimo?: number;
  stockMaximo?: number;
}

export interface Umbrales {
  stockMinimo: number;
  stockMaximo: number;
}

/** La ficha después de una entrada o una salida, con los avisos a mostrar (por ejemplo, stock bajo el mínimo). */
export interface InventarioActualizado extends InsumoFicha {
  avisos: string[];
}

export interface DatosEntradaLote {
  cantidad: number;
  precioUnitario: number;
  proveedorId?: string;
  fechaVencimiento?: string;
}

export type TipoDeSalida = "EgresoConsumo" | "AjusteDesperdicio" | "BajaVencimiento";

export interface DatosMovimiento {
  tipoMovimiento: TipoDeSalida;
  cantidad?: number;
  motivo?: string;
  loteId?: string;
}

export interface LotePorVencer {
  loteId: string;
  insumo: { id: string; nombre: string };
  unidad: string;
  proveedor: { id: string; nombre: string } | null;
  fechaIngreso: string;
  fechaVencimiento: string;
  diasParaVencer: number;
  situacion: "PorVencer" | "Vencido";
  cantidadRestante: number;
}

export interface FiltrosLotesPorVencer {
  insumoId: string;
  proveedorId: string;
  estado: "" | "PorVencer" | "Vencido";
}

export interface ResumenVencimientos {
  porVencer: number;
  vencidos: number;
  diasAlerta: number;
}

export type Semaforo = "Rojo" | "Amarillo" | "Verde" | "SinUmbral";

export interface ExistenciaInsumo {
  id: string;
  nombre: string;
  unidad: string;
  stockActual: number;
  stockMinimo: number | null;
  semaforo: Semaforo;
  tieneLotesPorVencer: boolean;
  tieneLotesVencidos: boolean;
}

export interface ExistenciaProducto {
  id: string;
  nombre: string;
  categoria: string;
  esCompuesto: boolean;
  unidadBase: string;
  stock: number;
  desglose: { presentacion: string; cantidad: number }[];
  semaforo: "Rojo" | "Verde";
}

export interface ResumenStockBajo {
  bajoMinimo: number;
  nombres: string[];
}
