import type { Semaforo } from './consultar-existencias.dto';

export interface UnidadMedidaOpcion {
  id: string;
  nombre: string;
  sigla: string;
}

/** Lo que se muestra de cada insumo en el listado. */
export interface InsumoResumen {
  id: string;
  nombre: string;
  unidad: UnidadMedidaOpcion;
  esPerecedero: boolean;
  /** Suma de lo que les queda a sus lotes vigentes que no vencieron. */
  stockActual: number;
  stockMinimo: number | null;
  stockMaximo: number | null;
  /** Rojo bajo el mínimo, amarillo desde el mínimo hasta un 20 % más, verde por encima. */
  semaforo: Semaforo;
  /** Los proveedores que lo venden; los dados de baja no reciben cotizaciones. */
  proveedores: { id: string; nombre: string; activo: boolean }[];
  activo: boolean;
}

/** Cómo está un lote respecto de su vencimiento. */
export type SituacionLote = 'Vigente' | 'PorVencer' | 'Vencido';

/** Un lote con saldo, como se muestra en la ficha del insumo. */
export interface LoteDeInsumo {
  id: string;
  fechaIngreso: Date;
  fechaVencimiento: string | null;
  cantidadInicial: number;
  cantidadRestante: number;
  precioUnitarioCompra: number;
  proveedor: { id: string; nombre: string } | null;
  situacion: SituacionLote;
  /** Días que faltan para el vencimiento (negativo si ya venció); `null` si no vence. */
  diasParaVencer: number | null;
}

/** Un producto cuya receta usa el insumo, con la cantidad de cada escala. */
export interface RecetaQueLoUsa {
  producto: { id: string; nombre: string; activo: boolean; unidadBase: string };
  escalas: {
    unidadesRinde: number;
    esReferencia: boolean;
    cantidad: number;
    unidad: string;
  }[];
}

/**
 * Ficha completa. Las restricciones traen el mensaje listo para mostrar cuando la acción no está
 * permitida (o `null` si lo está): las reglas las decide el servidor.
 */
export interface InsumoFicha extends InsumoResumen {
  descripcion: string | null;
  /** Precio del último lote ingresado; `null` si todavía no entró ninguno. */
  precioVigente: number | null;
  /** Los lotes que todavía tienen saldo, del que vence antes al último. */
  lotes: LoteDeInsumo[];
  /** En qué recetas se usa y cuánto, por producto y escala. */
  recetas: RecetaQueLoUsa[];
  restricciones: {
    modificar: string | null;
    /** Por qué no se puede cambiar la unidad (por ejemplo, porque ya tiene lotes). */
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

/** La ficha después de una entrada o una salida, con los avisos que haya que mostrar. */
export interface InventarioActualizado extends InsumoFicha {
  avisos: string[];
}

/** Un lote vencido o por vencer, para la consulta de Lotes Próximos a Vencer. */
export interface LotePorVencer {
  loteId: string;
  insumo: { id: string; nombre: string };
  unidad: string;
  proveedor: { id: string; nombre: string } | null;
  fechaIngreso: Date;
  fechaVencimiento: string;
  diasParaVencer: number;
  situacion: 'PorVencer' | 'Vencido';
  cantidadRestante: number;
}

/** Cuántos insumos están por debajo de su mínimo, para el aviso del inicio del panel. */
export interface ResumenStockBajo {
  bajoMinimo: number;
  /** Los primeros nombres, para mostrar en el aviso. */
  nombres: string[];
}

/** Cuántos lotes requieren atención, para el aviso del inicio del panel. */
export interface ResumenVencimientos {
  porVencer: number;
  vencidos: number;
  diasAlerta: number;
}

/** Una fila de la pestaña "Materias Primas" de Existencias. */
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
