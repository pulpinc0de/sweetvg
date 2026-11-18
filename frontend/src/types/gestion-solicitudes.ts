/** Lo que devuelve la API de gestión de solicitudes (lado del negocio). Todo lo calcula el servidor. */

/** Una fila de la bandeja de solicitudes pendientes. */
export interface SolicitudPendiente {
  id: string;
  numeroSolicitud: number;
  cliente: string;
  tipoPedido: string;
  tipoPedidoEtiqueta: string;
  /** Momentos `ISO`. */
  fechaSolicitud: string;
  fechaRetiroSolicitada: string;
  fechaLimiteRespuesta: string;
  /** Cuánto falta para que venza el plazo de respuesta; negativo si ya pasó. */
  minutosParaResponder: number;
}

export interface DetalleDeSolicitudNegocio extends SolicitudPendiente {
  estado: string;
  contacto: { telefono: string | null; email: string | null };
  cubierta: string | null;
  tematica: string | null;
  dedicatoria: string | null;
  pisos: {
    numeroPiso: number;
    forma: string;
    pesoKg: number;
    porciones: number;
    sabor: string;
    relleno: string;
  }[];
  items: {
    productoId: string;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
  imagenes: { ruta: string; url: string }[];
  pesoTotalKg: number;
  porcionesTotales: number;
  precioBaseTorta: number | null;
  subtotalMesaDulce: number | null;
  /** Si hay que completar la estimación de costo (el pedido incluye torta). */
  requiereEstimacion: boolean;
  valorHora: number;
  porcentajeSena: number;
  /** Si se puede confirmar o rechazar; si no, por qué. */
  puedeProcesarse: boolean;
  motivoNoProcesable: string | null;
}

/** La estimación que carga el negocio para una torta. Todos los campos son opcionales al escribir. */
export interface DatosDeEstimacionNegocio {
  costoDiseno?: number;
  descripcionInsumosEspeciales?: string;
  montoInsumosEspeciales?: number;
  horasManoObra?: number;
}

export interface DatosDeConfirmacion extends DatosDeEstimacionNegocio {
  notaParaCliente?: string;
}

export interface Presupuesto {
  precioBaseTorta: number | null;
  subtotalMesaDulce: number | null;
  costoDiseno: number;
  montoInsumosEspeciales: number;
  horasManoObra: number;
  valorHora: number;
  porcentajeSena: number;
  manoObra: number;
  subtotalEstimacion: number;
  totalTorta: number;
  totalMesaDulce: number;
  total: number;
  sena: number;
  saldo: number;
}

export interface SolicitudConfirmada {
  pedidoId: string;
  numeroPedido: number;
  total: number;
  montoSena: number;
  /** Momento `ISO`. */
  fechaLimiteSena: string;
  /** Falso si no se pudo mandar el correo: el cliente igual la ve en "Mis Pedidos". */
  correoEnviado: boolean;
}

export type MotivoDeRechazo =
  | "FechaNoDisponible"
  | "DisenoNoRealizable"
  | "DatosInsuficientes"
  | "Otro";

export interface DatosDeRechazo {
  motivo: MotivoDeRechazo;
  mensaje?: string;
}

/** Cuántas solicitudes esperan respuesta y cuándo vence la más urgente. */
export interface ResumenDePendientes {
  cantidad: number;
  proximoVencimiento: string | null;
}
