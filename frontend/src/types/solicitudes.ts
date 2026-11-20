/** Lo que devuelve la API para armar y comprar un pedido personalizado. Todo lo calcula y decide el servidor. */

import type { DiaDeRetiro } from "@/types/compras";

export type TipoPedido = "Torta" | "MesaDulce" | "TortaConMesaDulce";
export type Cubierta = "Crema" | "PastaDeAzucar";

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
    /** Cómo se paga: la seña ahora, por billetera virtual, y el resto al retirar. */
    avisoSena: string;
    /** Que la seña no se devuelve. */
    avisoNoReintegro: string;
    /** Hasta cuándo se puede cancelar, según el tipo de pedido. */
    plazoCancelacion: Record<TipoPedido, string>;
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
  /** Lo que queda por pagar al retirar: total menos seña. */
  saldoEstimado: number | null;
}

export interface ImagenSubida {
  ruta: string;
  url: string;
}

/** Lo que se manda para calcular el precio o comprar el pedido. */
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

export interface DatosDeCompra extends DatosDeEstimacion {
  fecha: string;
  hora: string;
  tematica?: string;
  dedicatoria?: string;
  imagenes?: string[];
  aceptaTerminos?: boolean;
  /** La seña que el cliente vio en el resumen: si el precio cambió, el servidor no cobra y avisa. */
  montoSenaInformado: number;
}

/** La seña de un pedido que todavía no se acreditó, con lo que hace falta para pagarla. */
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

/** El saldo de un pedido listo para retirar, que el cliente puede pagar online. */
export interface SaldoPropio {
  monto: number;
  /** El servidor decide si se puede iniciar el pago ahora. */
  puedePagar: boolean;
  /** Hay un pago del saldo esperando la confirmación de la billetera virtual. */
  esperandoConfirmacion: boolean;
}

/** El cobro del saldo, listo para mandar al cliente al checkout. */
export interface SaldoIniciado {
  pedidoId: string;
  numeroPedido: number;
  montoSaldo: number;
  urlPago: string;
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

/** Una fila de "Mis Pedidos": un pedido personalizado o una compra, ya lista para mostrar. */
export interface PedidoPropio {
  tipo: "Pedido" | "Compra";
  id: string;
  numero: number;
  tipoEtiqueta: string;
  /** Qué se pidió, en una línea; solo en el detalle de un pedido. */
  descripcion?: string | null;
  /** Cuándo se hizo el pedido o la compra (momento `ISO`). */
  fechaCompra: string;
  /** Momento `ISO`. */
  fechaRetiro: string | null;
  montoTotal: number;
  montoAbonado: number;
  estado: string;
  estadoEtiqueta: string;
  mensaje: string | null;
  /** Lo que falta pagar; solo en los pedidos. */
  saldoPendiente: number | null;
  /** Momento `ISO` hasta el que se puede cancelar; nulo mientras no se acreditó la seña. */
  fechaLimiteCancelacion: string | null;
  /** Solo en los pedidos que esperan la seña. */
  sena: SenaPropia | null;
  /** Solo en los pedidos listos para retirar a los que les queda saldo: se puede pagar online. */
  saldo: SaldoPropio | null;
  /** Presente solo si el cliente puede cancelar el pedido ahora (sin pagar la seña o dentro del plazo). */
  cancelacion: CancelacionPropia | null;
}
