import type { DiaDeRetiro } from '../../compras/retiro.calculos';
import type { TextosDeSolicitud } from '../../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';

export interface OpcionDeLista<T extends string = string> {
  valor: T;
  etiqueta: string;
}

/** Todo lo que el formulario necesita para ofrecer opciones y mostrar reglas. Lo decide el servidor. */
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
  textos: TextosDeSolicitud;
}

/** Los días y horas de retiro que se pueden elegir para un tipo de pedido. */
export interface HorariosDeSolicitud {
  hoy: string;
  /** Desde qué día (`AAAA-MM-DD`) se puede elegir, según la anticipación mínima del tipo de pedido. */
  fechaMinima: string | null;
  /** Hasta qué día se puede elegir, según la anticipación máxima. */
  fechaMaxima: string | null;
  anticipacionDias: number;
  anticipacionMaximaDias: number;
  /** Por qué hay días que no se pueden elegir (anticipación mínima y máxima), para mostrar junto al calendario. */
  aclaracion: string;
  dias: DiaDeRetiro[];
}

export interface PisoEstimado {
  numeroPiso: number;
  porciones: number;
}

export interface ItemEstimado {
  productoId: string;
  nombre: string;
  /** Unidades. */
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

/** El precio de una solicitud, calculado por el servidor con los valores vigentes. */
export interface EstimacionVista {
  pisos: PisoEstimado[];
  pesoTotalKg: number;
  porcionesTotales: number;
  /** Peso total por el precio del kilo de la cubierta. Null si no incluye torta o no hay precio. */
  precioBaseTorta: number | null;
  /** Lo que se suma a la torta según la cubierta: monto fijo y mano de obra. Null sin torta o sin precio. */
  agregadosTorta: {
    montoFijoCubierta: number;
    horasManoObra: number;
    manoObra: number;
  } | null;
  /** Precio base + monto fijo + mano de obra. Null sin torta o sin precio. */
  totalTorta: number | null;
  items: ItemEstimado[];
  /** Null si no incluye mesa dulce. */
  subtotalMesaDulce: number | null;
  /** Null si todavía no se puede calcular (falta el precio de la cubierta). */
  totalEstimado: number | null;
  senaEstimada: number | null;
  /** Lo que queda por pagar al retirar: total menos seña. */
  saldoEstimado: number | null;
}

export interface PisoVista {
  numeroPiso: number;
  forma: string;
  pesoKg: number;
  porciones: number;
  sabor: string;
  relleno: string;
}

/** Una imagen de referencia: su ruta en el almacenamiento y una dirección con vencimiento para verla. */
export interface ImagenVista {
  ruta: string;
  url: string;
}

/** Una solicitud propia, lista para mostrar. */
export interface SolicitudVista {
  id: string;
  numeroSolicitud: number;
  tipoPedido: string;
  tipoPedidoEtiqueta: string;
  estado: string;
  fechaSolicitud: Date;
  fechaRetiroSolicitada: Date;
  /** Hasta cuándo tiene el negocio para responder. */
  fechaLimiteRespuesta: Date;
  cubierta: string | null;
  tematica: string | null;
  dedicatoria: string | null;
  cantidadImagenes: number;
  /** Con sus direcciones para verlas: solo en el detalle de una solicitud, no en el listado. */
  imagenes: ImagenVista[];
  pisos: PisoVista[];
  estimacion: EstimacionVista;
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
  tipoPedido: string;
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
  imagenes: ImagenVista[];
  /** Null si el día o la hora de antes ya no se pueden elegir: hay que elegir de nuevo. */
  fecha: string | null;
  hora: string | null;
  /** Lo que cambió respecto de la solicitud original, para avisarle al cliente. */
  avisos: string[];
}
