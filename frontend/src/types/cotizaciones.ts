/** Lo que devuelve la API de cotizaciones a proveedores. Todo lo calcula y decide el servidor. */

import type { PromedioDeCalificaciones } from "./inventario";

export type NivelCalificacion = "Bajo" | "Medio" | "Alto";
export type EstadoRonda = "Abierta" | "Cerrada" | "Encargada";

/** Lo que ve el proveedor en la página de su enlace. */
export interface CotizacionParaProveedor {
  numeroSdc: number;
  proveedor: string;
  /** Momento `ISO`. */
  fechaVencimiento: string;
  abierta: boolean;
  motivoCerrada: string | null;
  fechaRespuesta: string | null;
  items: {
    detalleId: string;
    insumo: string;
    unidad: string;
    cantidadSolicitada: number;
    precioUnitario: number | null;
    cantidadOfrecida: number | null;
    noLoTengo: boolean;
  }[];
}

/** Lo que manda el proveedor por cada insumo. */
export interface RespuestaDeInsumo {
  detalleId: string;
  noLoTengo?: boolean;
  precioUnitario?: number;
  cantidadOfrecida?: number;
}

export interface RondaResumen {
  id: string;
  numero: number;
  fechaCreacion: string;
  fechaCierre: string | null;
  estado: EstadoRonda;
  estadoEtiqueta: string;
  proveedores: number;
  respondieron: number;
  insumos: string[];
}

export interface OfertaDeInsumo {
  solicitudId: string;
  proveedor: string;
  respondio: boolean;
  precioUnitario: number | null;
  cantidadOfrecida: number | null;
  calificacion: number | null;
  cantidadEncargada: number | null;
}

export interface InsumoDeLaRonda {
  insumoId: string;
  nombre: string;
  unidad: string;
  cantidadSolicitada: number;
  ofertas: OfertaDeInsumo[];
  faltante: number | null;
}

export interface SolicitudDeLaRonda {
  id: string;
  numeroSdc: number;
  proveedor: string;
  emailDestino: string;
  estado: string;
  estadoEtiqueta: string;
  fechaVencimiento: string | null;
  fechaRespuesta: string | null;
  fechaEncargo: string | null;
  totalEncargado: number | null;
  calificacion: { despacho: NivelCalificacion; precio: NivelCalificacion; calidad: NivelCalificacion } | null;
  promedioProveedor: PromedioDeCalificaciones | null;
  puedeReenviarEnlace: boolean;
  puedeCalificar: boolean;
}

export interface RondaDetalle extends Omit<RondaResumen, "insumos"> {
  insumos: InsumoDeLaRonda[];
  solicitudes: SolicitudDeLaRonda[];
  acciones: { cerrar: boolean; encargar: boolean };
  avisos: string[];
}
