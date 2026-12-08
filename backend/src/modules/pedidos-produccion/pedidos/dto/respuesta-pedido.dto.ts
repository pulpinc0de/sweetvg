import type { EstadoDeInsumos } from '../insumos-del-pedido.service';

import type { CampoModificable, SiguienteEstado } from '../pedidos.reglas';
/** Una fila de "Buscar Pedido". */
export interface PedidoEncontrado {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedido: string;
  tipoPedidoEtiqueta: string;
  canal: string;
  canalEtiqueta: string;
  /** Cuándo se tomó el pedido. */
  fechaPedido: Date;
  fechaRetiro: Date;
  estado: string;
  estadoEtiqueta: string;
  montoTotal: number;
}

/** Un pedido que canceló el propio cliente, para el aviso del inicio del panel. */
export interface PedidoCanceladoPorCliente {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedidoEtiqueta: string;
  /** La fecha de retiro que quedó libre. */
  fechaRetiro: Date;
  fechaCancelacion: Date;
  /** Si estaba señado: la seña queda retenida (no se reintegra). */
  conSena: boolean;
  montoRetenido: number;
}

/** Una fila de la Agenda de Pedidos: lo que hace falta para el seguimiento de cobros y retiros. */
export interface PedidoDeAgenda {
  id: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedido: string;
  tipoPedidoEtiqueta: string;
  fechaRetiro: Date;
  estado: string;
  estadoEtiqueta: string;
  estadoPago: string;
  estadoPagoEtiqueta: string;
  saldoPendiente: number;
}

export interface PisoDelPedido {
  numeroPiso: number;
  forma: string;
  pesoKg: number;
  porciones: number;
  sabor: string;
  relleno: string;
}

export interface CambioDeEstadoVista {
  estado: string;
  estadoEtiqueta: string;
  /** El estado que tenía antes; nulo en el primero. */
  estadoAnteriorEtiqueta: string | null;
  fechaHora: Date;
  /** Quién lo cambió; nulo si fue automático (por ejemplo, al acreditarse la seña online). */
  usuario: string | null;
}

export interface PagoVista {
  fechaHora: Date;
  tipoEtiqueta: string;
  medioPago: string;
  monto: number;
  estado: string;
  estadoEtiqueta: string;
  comprobante: string | null;
}

/** El detalle completo de un pedido, por bloques, tal como lo pide "Consultar Detalle de Pedido". */
export interface DetalleDePedidoNegocio {
  id: string;
  /**
   * Los insumos del pedido: lo necesario, lo reservado y lo que falta, con los avisos (faltantes,
   * lotes que vencen antes del retiro). Null en los pedidos anteriores a las reservas.
   */
  insumos: EstadoDeInsumos | null;
  numero: number;
  estado: string;
  estadoEtiqueta: string;
  fechaPedido: Date;
  cliente: {
    nombre: string;
    apellido: string;
    telefono: string | null;
    email: string | null;
  };
  comercial: {
    tipoPedido: string;
    tipoPedidoEtiqueta: string;
    canal: string;
    canalEtiqueta: string;
    montoTotal: number;
    porcentajeSena: number;
    montoSena: number;
    montoAbonado: number;
    saldoPendiente: number;
    estadoPago: string;
    estadoPagoEtiqueta: string;
  };
  /** Nulo si el pedido no incluye torta. */
  torta: {
    cubierta: string | null;
    pisos: PisoDelPedido[];
    pesoTotalKg: number;
    porcionesTotales: number;
    /**
     * El desglose del precio de la torta; nulo si no hay. Los valores por cubierta están desde el
     * precio automático; el diseño y los insumos especiales, solo en los pedidos anteriores.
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
  /** Nulo si el pedido no incluye mesa dulce. */
  mesaDulce: {
    items: {
      nombre: string;
      cantidad: number;
      precioUnitario: number;
      subtotal: number;
    }[];
    subtotal: number;
  } | null;
  diseno: {
    tematica: string | null;
    dedicatoria: string | null;
    imagenes: { ruta: string; url: string }[];
  };
  /**
   * Lo que el personal puede hacer con el pedido, según el servidor: qué datos se pueden cambiar
   * y, si no se puede modificar o cancelar, por qué.
   */
  acciones: {
    camposModificables: CampoModificable[];
    motivoSinModificar: string | null;
    motivoSinCancelar: string | null;
    /** El próximo paso en la cocina (con el texto de su botón); nulo si no avanza. */
    siguienteEstado: SiguienteEstado | null;
  };
  control: {
    fechaRetiro: Date;
    /** El mismo retiro en hora de Argentina, para editarlo. */
    retiro: { fecha: string; hora: string };
    /** Mientras espera la seña online, hasta cuándo puede pagarla. */
    fechaLimiteSena: Date | null;
    fechaAcreditacionSena: Date | null;
    /** Hasta cuándo se puede cancelar; nulo mientras no se acreditó la seña. */
    fechaLimiteCancelacion: Date | null;
    /** Si hoy todavía se puede cancelar (señado y dentro del plazo). */
    cancelacionVigente: boolean;
    historial: CambioDeEstadoVista[];
    pagos: PagoVista[];
    notasProduccion: string | null;
    notaParaCliente: string | null;
    motivoCancelacion: string | null;
    /** La orden de producción, si ya se generó. */
    ordenDeProduccion: {
      fechaInicioSugerida: string;
      tiempoEstimadoDias: number;
      estado: string;
    } | null;
  };
}

/** Una orden en la Agenda de Producción: lo que hace falta para planificar la cocina. */
export interface OrdenDeLaAgenda {
  ordenId: string;
  pedidoId: string;
  numero: number;
  cliente: string;
  telefono: string | null;
  tipoPedidoEtiqueta: string;
  /** Qué hay que preparar, en una línea (por ejemplo, "Torta de 2 pisos, 3 kg · 24 u. de mesa dulce"). */
  descripcion: string;
  fechaRetiro: Date;
  /** `AAAA-MM-DD`. */
  fechaInicioSugerida: string;
  /** El tiempo calculado, el ajuste del Administrador y el total que se usa. */
  tiempoEstimadoDias: number;
  ajusteManual: number;
  diasDeTrabajo: number;
  /** Si el Administrador todavía puede ajustar el tiempo (la orden no empezó). */
  ajustable: boolean;
  estado: string;
  estadoEtiqueta: string;
  /** Debería haber empezado y todavía no empezó. */
  enRiesgo: boolean;
  siguienteEstado: SiguienteEstado | null;
  saldoPendiente: number;
}

export interface SemanaDeProduccion {
  /** Lunes y domingo, `AAAA-MM-DD`. */
  desde: string;
  hasta: string;
  /** Pedidos que se retiran esa semana (sin contar los cancelados). */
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
    /** Los en curso que se retiran de lunes a domingo de esta semana. */
    seRetiranEstaSemana: number;
  };
  produccion: {
    /** Señados cuya producción todavía no empezó. */
    porEmpezar: number;
    enProduccion: number;
    /** Debían empezar y todavía no empezaron. */
    enRiesgo: number;
    /** La carga de esta semana frente a la capacidad semanal. */
    semana: SemanaDeProduccion;
  };
}

export interface AgendaDeProduccion {
  hoy: string;
  ordenes: OrdenDeLaAgenda[];
  semanas: SemanaDeProduccion[];
  periodosNoLaborables: {
    fechaDesde: string;
    fechaHasta: string;
    motivo: string;
  }[];
}
