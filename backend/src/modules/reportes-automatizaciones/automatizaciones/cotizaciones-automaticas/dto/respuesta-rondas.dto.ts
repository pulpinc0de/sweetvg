import type { PromedioDeCalificaciones } from '../../../../inventario-catalogo/proveedores/calificaciones.calculos';
import type { NivelCalificacion } from '../../../../inventario-catalogo/proveedores/entities/solicitud-cotizacion.entity';

/** Lo que ve el proveedor en la página del enlace. */
export interface CotizacionParaProveedor {
  numeroSdc: number;
  proveedor: string;
  fechaVencimiento: Date;
  /** Si puede cargar o corregir ahora. */
  abierta: boolean;
  /** Por qué ya no se puede responder; null mientras está abierta. */
  motivoCerrada: string | null;
  fechaRespuesta: Date | null;
  items: {
    detalleId: string;
    insumo: string;
    unidad: string;
    cantidadSolicitada: number;
    /** Lo que cargó; null si todavía no respondió o no lo tiene. */
    precioUnitario: number | null;
    cantidadOfrecida: number | null;
    noLoTengo: boolean;
  }[];
}

/** Una ronda en el listado del panel. */
export interface RondaResumen {
  id: string;
  numero: number;
  fechaCreacion: Date;
  fechaCierre: Date | null;
  estado: string;
  estadoEtiqueta: string;
  /** Cuántos proveedores recibieron la solicitud y cuántos respondieron. */
  proveedores: number;
  respondieron: number;
  insumos: string[];
}

/** Lo que cotizó un proveedor para un insumo, en la comparación. */
export interface OfertaDeInsumo {
  solicitudId: string;
  proveedor: string;
  respondio: boolean;
  precioUnitario: number | null;
  cantidadOfrecida: number | null;
  /** El promedio general de sus calificaciones (de 1 a 3); null si no tiene. */
  calificacion: number | null;
  /** Lo que se le adjudicó al cerrar; null si nada. */
  cantidadEncargada: number | null;
}

export interface InsumoDeLaRonda {
  insumoId: string;
  nombre: string;
  unidad: string;
  cantidadSolicitada: number;
  /** Del menor precio al mayor; los que no respondieron o no lo tienen, al final. */
  ofertas: OfertaDeInsumo[];
  /** Lo que quedó sin cubrir después de repartir (0 si se cubrió todo); null mientras está abierta. */
  faltante: number | null;
}

export interface SolicitudDeLaRonda {
  id: string;
  numeroSdc: number;
  proveedor: string;
  emailDestino: string;
  estado: string;
  estadoEtiqueta: string;
  fechaVencimiento: Date | null;
  fechaRespuesta: Date | null;
  fechaEncargo: Date | null;
  /** Lo que se le encargó, a los precios que cotizó. */
  totalEncargado: number | null;
  calificacion: {
    despacho: NivelCalificacion;
    precio: NivelCalificacion;
    calidad: NivelCalificacion;
  } | null;
  /** El promedio del proveedor en todos sus encargos calificados. */
  promedioProveedor: PromedioDeCalificaciones | null;
  puedeReenviarEnlace: boolean;
  puedeCalificar: boolean;
}

/** Una ronda con la comparación por insumo y lo que se puede hacer con ella. */
export interface RondaDetalle extends Omit<RondaResumen, 'insumos'> {
  insumos: InsumoDeLaRonda[];
  solicitudes: SolicitudDeLaRonda[];
  acciones: {
    cerrar: boolean;
    encargar: boolean;
  };
  /** Lo que conviene saber después de una acción (por ejemplo, un correo que no salió). */
  avisos: string[];
}
