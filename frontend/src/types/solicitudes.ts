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
  /** Hasta qué día se puede elegir, según la anticipación máxima. */
  fechaMaxima: string | null;
  anticipacionDias: number;
  anticipacionMaximaDias: number;
  /** Por qué hay días tachados (anticipación mínima y máxima), escrito por el servidor. */
  aclaracion: string;
  dias: DiaDeRetiro[];
}

export interface Estimacion {
  pisos: { numeroPiso: number; porciones: number }[];
  pesoTotalKg: number;
  porcionesTotales: number;
  precioBaseTorta: number | null;
  /** Lo que se suma a la torta según la cubierta. Null sin torta o sin precio. */
  agregadosTorta: { montoFijoCubierta: number; horasManoObra: number; manoObra: number } | null;
  /** Precio base + monto fijo + mano de obra. Null sin torta o sin precio. */
  totalTorta: number | null;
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

/** La seña de un pedido confirmado que todavía no se pagó, con lo que hace falta para pagarla. */
export interface SenaPropia {
  monto: number;
  /** Momento `ISO`: pasado ese momento el pedido se cancela. */
  fechaLimite: string | null;
  /** El servidor decide si se puede iniciar el pago ahora. */
  puedePagar: boolean;
  /** Hay un pago en curso esperando la confirmación de la billetera virtual. */
  esperandoConfirmacion: boolean;
  /** El aviso que el cliente tiene que ver antes de pagar. */
  aviso: string;
}

/** Cancelar el pedido es posible ahora, y esto es lo que se le explica antes de confirmar. */
export interface CancelacionPropia {
  aviso: string;
}

/** El cobro de la seña, listo para mandar al cliente al checkout. */
export interface SenaIniciada {
  pedidoId: string;
  numeroPedido: number;
  montoSena: number;
  urlPago: string;
}

/** Una fila de "Mis Pedidos": una solicitud, un pedido confirmado o una compra, ya lista para mostrar. */
export interface PedidoPropio {
  tipo: "Solicitud" | "Pedido" | "Compra";
  id: string;
  numero: number;
  tipoEtiqueta: string;
  /** Cuándo se hizo la solicitud, el pedido o la compra (momento `ISO`). */
  fechaCompra: string;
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
  /** Lo que falta pagar; solo en los pedidos confirmados. */
  saldoPendiente: number | null;
  /** Momento `ISO` hasta el que se puede cancelar; nulo mientras no se acreditó la seña. */
  fechaLimiteCancelacion: string | null;
  /** Solo en los pedidos confirmados que esperan la seña. */
  sena: SenaPropia | null;
  /** Presente solo si el cliente puede cancelar el pedido ahora (sin pagar la seña o dentro del plazo). */
  cancelacion: CancelacionPropia | null;
}
