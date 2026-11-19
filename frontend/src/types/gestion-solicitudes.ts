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
  valorHora: number;
  porcentajeSena: number;
  /** Si se puede confirmar o rechazar; si no, por qué. */
  puedeProcesarse: boolean;
  motivoNoProcesable: string | null;
}

/** Al confirmar solo se puede dejar un mensaje: el precio lo calcula el servidor. */
export interface DatosDeConfirmacion {
  notaParaCliente?: string;
}

/** El precio que calcula el servidor con la tarifa vigente de la cubierta. */
export interface Presupuesto {
  precioBaseTorta: number | null;
  subtotalMesaDulce: number | null;
  /** Null si el pedido no incluye torta. */
  precioPorKilo: number | null;
  montoFijoCubierta: number;
  horasManoObraPorKilo: number;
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
