export type EstadoPedido =
  | "PendienteDeSena"
  | "Senado"
  | "EnProduccion"
  | "ListoParaEntrega"
  | "Entregado"
  | "Cancelado";

/** Los estados que muestra la Agenda de Pedidos. */
export type EstadoDeLaAgenda = "Senado" | "EnProduccion" | "ListoParaEntrega";

export type TipoDePedido = "Torta" | "MesaDulce" | "TortaConMesaDulce";

export type EstadoDePago = "SinPagos" | "SenaPagada" | "PagadoCompleto";

/** Una fila de "Buscar Pedido". Los textos (etiquetas) los arma el servidor. */
export interface PedidoEncontrado {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedido: TipoDePedido;
  tipoPedidoEtiqueta: string;
  canal: string;
  canalEtiqueta: string;
  /** Cuándo se tomó el pedido (momento `ISO`). */
  fechaPedido: string;
  /** Momento `ISO`. */
  fechaRetiro: string;
  estado: EstadoPedido;
  estadoEtiqueta: string;
  montoTotal: number;
}

/** Una fila de la Agenda de Pedidos. El estado de pago y el saldo los calcula el servidor. */
export interface PedidoDeAgenda {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedido: TipoDePedido;
  tipoPedidoEtiqueta: string;
  fechaRetiro: string;
  estado: EstadoDeLaAgenda;
  estadoEtiqueta: string;
  estadoPago: EstadoDePago;
  estadoPagoEtiqueta: string;
  saldoPendiente: number;
}

export interface FiltrosDeFecha {
  /** `AAAA-MM-DD`, o vacío. */
  desde: string;
  hasta: string;
}

export interface FiltrosDeBusqueda extends FiltrosDeFecha {
  busqueda: string;
  estado: "" | EstadoPedido;
  /** Por fecha de retiro o de compra. */
  orden: "retiro" | "compra";
  /** Lo más reciente primero o lo más antiguo primero. */
  sentido: "reciente" | "antiguo";
  pagina: number;
}

export interface FiltrosDeAgenda extends FiltrosDeFecha {
  estado: "" | EstadoDeLaAgenda;
  tipo: "" | TipoDePedido;
}

export interface PisoDelPedido {
  numeroPiso: number;
  forma: string;
  pesoKg: number;
  porciones: number;
  sabor: string;
  relleno: string;
}

export interface CambioDeEstado {
  estado: EstadoPedido;
  estadoEtiqueta: string;
  estadoAnteriorEtiqueta: string | null;
  fechaHora: string;
  /** Nulo si el cambio lo hizo el sistema. */
  usuario: string | null;
}

export interface PagoDelPedido {
  fechaHora: string;
  tipoEtiqueta: string;
  medioPago: string;
  monto: number;
  estado: string;
  estadoEtiqueta: string;
  comprobante: string | null;
}

/** El detalle completo de un pedido, por bloques. Todo lo calculado viene del servidor. */
export interface SiguienteEstado {
  estado: EstadoPedido;
  accion: string;
}

export type CampoModificable = "fechaRetiro" | "tematica" | "dedicatoria" | "notasProduccion";

export interface CambiosDePedido {
  estadoVisto: EstadoPedido;
  fecha?: string;
  hora?: string;
  tematica?: string;
  dedicatoria?: string;
  notasProduccion?: string;
}

/** Un insumo del pedido: lo que necesita, lo reservado, lo ya usado y lo que falta. */
export interface InsumoDelPedido {
  insumoId: string;
  insumo: string;
  unidad: string;
  necesario: number;
  reservado: number;
  consumido: number;
  faltante: number;
  /** Alguno de los lotes reservados vence antes del día de retiro. */
  venceAntesDelRetiro: boolean;
}

/** Un pedido en curso con algún problema de insumos. */
export interface PedidoConAvisoDeInsumos {
  pedidoId: string;
  numero: number;
  /** Momento `ISO`. */
  fechaRetiro: string;
  avisos: string[];
}

export interface DetalleDePedidoNegocio {
  id: string;
  /** Null en los pedidos anteriores a las reservas de insumos. */
  insumos: { insumos: InsumoDelPedido[]; avisos: string[] } | null;
  numero: number;
  estado: EstadoPedido;
  estadoEtiqueta: string;
  fechaPedido: string;
  cliente: {
    nombre: string;
    apellido: string;
    telefono: string | null;
    email: string | null;
  };
  comercial: {
    tipoPedido: TipoDePedido;
    tipoPedidoEtiqueta: string;
    canal: string;
    canalEtiqueta: string;
    montoTotal: number;
    porcentajeSena: number;
    montoSena: number;
    montoAbonado: number;
    saldoPendiente: number;
    estadoPago: EstadoDePago;
    estadoPagoEtiqueta: string;
  };
  torta: {
    cubierta: string | null;
    pisos: PisoDelPedido[];
    pesoTotalKg: number;
    porcionesTotales: number;
    /**
     * El desglose del precio. Los valores por cubierta están desde el precio automático; el diseño y
     * los insumos especiales, solo en los pedidos anteriores (si no, son null).
     */
    estimacion: {
      precioKiloCubierta: number | null;
      montoFijoCubierta: number | null;
      horasManoObraPorKilo: number | null;
      costoDiseno: number | null;
      descripcionInsumosEspeciales: string | null;
      montoInsumosEspeciales: number | null;
      horasManoObra: number;
      valorHoraAplicado: number;
      manoObra: number;
      subtotal: number;
    } | null;
  } | null;
  mesaDulce: {
    items: { nombre: string; cantidad: number; precioUnitario: number; subtotal: number }[];
    subtotal: number;
  } | null;
  diseno: {
    tematica: string | null;
    dedicatoria: string | null;
    imagenes: { ruta: string; url: string }[];
  };
  /** Lo que el personal puede hacer con el pedido, según el servidor. */
  acciones: {
    camposModificables: CampoModificable[];
    motivoSinModificar: string | null;
    motivoSinCancelar: string | null;
    /** El próximo paso en la cocina, con el texto de su botón; nulo si no avanza. */
    siguienteEstado: SiguienteEstado | null;
  };
  control: {
    fechaRetiro: string;
    /** El mismo retiro en hora de Argentina, para editarlo. */
    retiro: { fecha: string; hora: string };
    fechaLimiteSena: string | null;
    fechaAcreditacionSena: string | null;
    fechaLimiteCancelacion: string | null;
    cancelacionVigente: boolean;
    historial: CambioDeEstado[];
    pagos: PagoDelPedido[];
    notasProduccion: string | null;
    notaParaCliente: string | null;
    motivoCancelacion: string | null;
    ordenDeProduccion: {
      /** `AAAA-MM-DD`. */
      fechaInicioSugerida: string;
      tiempoEstimadoDias: number;
      estado: string;
    } | null;
  };
}

export interface OrdenDeLaAgenda {
  ordenId: string;
  pedidoId: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedidoEtiqueta: string;
  descripcion: string;
  fechaRetiro: string;
  /** `AAAA-MM-DD`. */
  fechaInicioSugerida: string;
  tiempoEstimadoDias: number;
  ajusteManual: number;
  diasDeTrabajo: number;
  ajustable: boolean;
  estado: EstadoDeLaAgenda;
  estadoEtiqueta: string;
  enRiesgo: boolean;
  siguienteEstado: SiguienteEstado | null;
  saldoPendiente: number;
}

export interface SemanaDeProduccion {
  desde: string;
  hasta: string;
  pedidos: number;
  capacidadMaxima: number;
  alerta: boolean;
}

/** Los números del inicio del panel. Los calcula el servidor. */
export interface ResumenDelInicio {
  pedidos: {
    /** Señados, en producción y listos para entregar. */
    enCurso: number;
    listosParaEntregar: number;
    seRetiranEstaSemana: number;
  };
  produccion: {
    porEmpezar: number;
    enProduccion: number;
    /** Debían empezar y todavía no empezaron. */
    enRiesgo: number;
    semana: SemanaDeProduccion;
  };
}

export interface AgendaDeProduccion {
  hoy: string;
  ordenes: OrdenDeLaAgenda[];
  semanas: SemanaDeProduccion[];
  periodosNoLaborables: { fechaDesde: string; fechaHasta: string; motivo: string }[];
}

/** Un pedido que canceló el propio cliente (últimos días), para el aviso del inicio del panel. */
export interface PedidoCanceladoPorCliente {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedidoEtiqueta: string;
  fechaRetiro: string;
  fechaCancelacion: string;
  conSena: boolean;
  montoRetenido: number;
}

export interface RetiroDelDia {
  tipo: "Pedido" | "CompraOnline";
  /** Del pedido o de la venta, según el tipo. */
  id: string;
  numero: number;
  cliente: string;
  hora: string;
  detalle: string;
  estadoEtiqueta: string;
}

export interface DiaDeRetiros {
  fecha: string;
  noLaborable: string | null;
  retiros: RetiroDelDia[];
}

export interface AgendaDelInicio {
  dias: DiaDeRetiros[];
  semanas: SemanaDeProduccion[];
  umbralAlerta: number;
}
