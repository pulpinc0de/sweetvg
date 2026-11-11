/** Lo que devuelve la API de solicitudes. Todo lo calcula y decide el servidor. */

import type { DiaDeRetiro } from "@/types/compras";

export type TipoPedido = "Torta" | "MesaDulce" | "TortaConMesaDulce";
export type Cubierta = "Crema" | "PastaDeAzucar";
export type EstadoSolicitud = "Pendiente" | "Confirmada" | "Rechazada" | "Vencida";

export interface OpcionDeLista {
  valor: string;
  etiqueta: string;
}

export interface OpcionesDeSolicitud {
  tipos: (OpcionDeLista & {
    incluyeTorta: boolean;
    incluyeMesaDulce: boolean;
    anticipacionDias: number;
  })[];
  cubiertas: (OpcionDeLista & { precioPorKilo: number | null })[];
  formas: OpcionDeLista[];
  tamanos: OpcionDeLista[];
  /** Los pesos que se pueden elegir para un piso, en kilos. */
  pesosPorPiso: number[];
  sabores: OpcionDeLista[];
  rellenos: OpcionDeLista[];
  mesaDulce: {
    productoId: string;
    nombre: string;
    descripcion: string | null;
    imagen: string | null;
    precioDocena: number;
    precioUnidad: number;
  }[];
  reglas: {
    maximoPisos: number;
    pesoMinimoPorPisoKg: number;
    pesoMaximoPorPisoKg: number;
    pasoDePesoKg: number;
    porcionesPorKilo: number;
    cantidadMinimaMesaDulce: number;
    multiploMesaDulce: number;
    maximoImagenes: number;
    tamanoMaximoImagenBytes: number;
    plazoRespuestaDias: number;
    porcentajeSena: number;
  };
  textos: {
    avisoTorta: string;
    avisoMesaDulce: string;
    terminosMesaDulce: string[];
  };
}

export interface HorariosDeSolicitud {
  hoy: string;
  fechaMinima: string | null;
  anticipacionDias: number;
  dias: DiaDeRetiro[];
}

export interface Estimacion {
  pisos: { numeroPiso: number; porciones: number }[];
  pesoTotalKg: number;
  porcionesTotales: number;
  precioBaseTorta: number | null;
  items: {
    productoId: string;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
  subtotalMesaDulce: number | null;
  totalEstimado: number | null;
  senaEstimada: number | null;
}

export interface ImagenSubida {
  ruta: string;
  url: string;
}

export interface PisoDeSolicitud {
  numeroPiso: number;
  forma: string;
  tamano: string;
  pesoKg: number;
  porciones: number;
  sabor: string;
  relleno: string;
}

export interface Solicitud {
  id: string;
  numeroSolicitud: number;
  tipoPedido: TipoPedido;
  tipoPedidoEtiqueta: string;
  estado: EstadoSolicitud;
  /** Momentos `ISO`. */
  fechaSolicitud: string;
  fechaRetiroSolicitada: string;
  fechaLimiteRespuesta: string;
  cubierta: string | null;
  tematica: string | null;
  dedicatoria: string | null;
  cantidadImagenes: number;
  imagenes: ImagenSubida[];
  pisos: PisoDeSolicitud[];
  estimacion: Estimacion;
  motivoRechazo: string | null;
  mensajeRechazo: string | null;
  /** Una solicitud vencida que todavía no se reenvió se puede reenviar. */
  puedeReenviar: boolean;
  /** Si ya se reenvió, la solicitud nueva. */
  reenviadaComo: { id: string; numero: number } | null;
}

/** Lo que se precarga en el formulario al reenviar una solicitud vencida. */
export interface BorradorDeReenvio {
  solicitudOriginalId: string;
  tipoPedido: TipoPedido;
  cubierta: string | null;
  pisos: {
    forma: string;
    formaPersonalizada: string;
    tamano: string;
    pesoKg: number | null;
    sabor: string;
    saborPersonalizado: string;
    relleno: string;
    rellenoPersonalizado: string;
  }[];
  items: { productoId: string; cantidad: number }[];
  tematica: string | null;
  dedicatoria: string | null;
  imagenes: ImagenSubida[];
  /** Null si el día o la hora de antes ya no se pueden elegir: hay que elegir de nuevo. */
  fecha: string | null;
  hora: string | null;
  /** Lo que cambió respecto de la solicitud original. */
  avisos: string[];
}

/** Lo que se manda para estimar o enviar una solicitud. */
export interface DatosDePiso {
  forma: string;
  formaPersonalizada?: string;
  tamano: string;
  pesoKg: number | null;
  sabor: string;
  saborPersonalizado?: string;
  relleno: string;
  rellenoPersonalizado?: string;
}

export interface DatosDeEstimacion {
  tipoPedido: TipoPedido;
  cubierta?: string;
  pisos?: DatosDePiso[];
  items?: { productoId: string; cantidad: number }[];
}

export interface DatosDeSolicitud extends DatosDeEstimacion {
  fecha: string;
  hora: string;
  tematica?: string;
  dedicatoria?: string;
  imagenes?: string[];
  aceptaTerminos?: boolean;
}

/** Una fila de "Mis Pedidos": una solicitud o una compra, ya lista para mostrar. */
export interface PedidoPropio {
  tipo: "Solicitud" | "Compra";
  id: string;
  numero: number;
  tipoEtiqueta: string;
  /** Momento `ISO`. */
  fechaRetiro: string | null;
  /** Null mientras el monto no está definido. */
  montoTotal: number | null;
  montoAbonado: number;
  estado: string;
  estadoEtiqueta: string;
  mensaje: string | null;
  puedeReenviar: boolean;
  reenviadaComo: { id: string; numero: number } | null;
}
