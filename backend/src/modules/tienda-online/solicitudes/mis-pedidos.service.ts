import { Injectable } from '@nestjs/common';
import { formatearFechaHora } from '../../../common/utils/fechas';
import { ComprasService } from '../compras/compras.service';
import type { SolicitudVista } from './dto/respuesta-solicitud.dto';
import { SolicitudesService } from './solicitudes.service';

/** Una fila de "Mis Pedidos": una solicitud o una compra, lista para mostrar. */
export interface PedidoPropio {
  tipo: 'Solicitud' | 'Compra';
  id: string;
  numero: number;
  /** Por ejemplo "Torta personalizada" o "Compra estándar". */
  tipoEtiqueta: string;
  fechaRetiro: Date | null;
  /** Null mientras el monto no está definido (una solicitud sin confirmar). */
  montoTotal: number | null;
  montoAbonado: number;
  estado: string;
  estadoEtiqueta: string;
  /** Lo que hay que saber de su estado, en lenguaje natural. */
  mensaje: string | null;
  /** Una solicitud vencida que todavía no se reenvió se puede reenviar. */
  puedeReenviar: boolean;
  /** Si ya se reenvió, la solicitud nueva. */
  reenviadaComo: { id: string; numero: number } | null;
}

const ETIQUETAS_ESTADO_SOLICITUD: Record<string, string> = {
  Pendiente: 'Pendiente',
  Confirmada: 'Confirmada',
  Rechazada: 'Rechazada',
  Vencida: 'Vencida',
};

/**
 * Los pedidos y compras del cliente en un solo listado, ordenado por fecha de retiro. Cada
 * estado trae el mensaje que corresponde: lo que hay que decirle al cliente lo decide el servidor.
 */
@Injectable()
export class MisPedidosService {
  constructor(
    private readonly solicitudes: SolicitudesService,
    private readonly compras: ComprasService,
  ) {}

  async listar(usuarioId: string): Promise<PedidoPropio[]> {
    const [solicitudes, compras] = await Promise.all([
      this.solicitudes.listarPropias(usuarioId),
      this.compras.pendientesDeRetiro(usuarioId),
    ]);

    const filas: PedidoPropio[] = [
      ...solicitudes.map((s) => this.deSolicitud(s)),
      ...compras.map((c): PedidoPropio => ({
        tipo: 'Compra',
        id: c.id,
        numero: c.numeroVenta,
        tipoEtiqueta: 'Compra estándar',
        fechaRetiro: c.fechaHoraRetiro,
        montoTotal: c.montoTotal,
        montoAbonado: c.montoTotal,
        estado: 'PagadoPendienteDeRetiro',
        estadoEtiqueta: 'Pagada, pendiente de retiro',
        mensaje: c.fechaHoraRetiro
          ? `Retirala en el local el ${formatearFechaHora(c.fechaHoraRetiro)} hs.`
          : null,
        puedeReenviar: false,
        reenviadaComo: null,
      })),
    ];
    // Primero lo que se retira antes; lo que no tiene fecha, al final.
    return filas.sort(
      (a, b) =>
        (a.fechaRetiro?.getTime() ?? Infinity) -
        (b.fechaRetiro?.getTime() ?? Infinity),
    );
  }

  private deSolicitud(solicitud: SolicitudVista): PedidoPropio {
    return {
      tipo: 'Solicitud',
      id: solicitud.id,
      numero: solicitud.numeroSolicitud,
      tipoEtiqueta: solicitud.tipoPedidoEtiqueta,
      fechaRetiro: solicitud.fechaRetiroSolicitada,
      // El monto se define cuando el negocio la confirma.
      montoTotal:
        solicitud.estado === 'Confirmada'
          ? solicitud.estimacion.totalEstimado
          : null,
      montoAbonado: 0,
      estado: solicitud.estado,
      estadoEtiqueta:
        ETIQUETAS_ESTADO_SOLICITUD[solicitud.estado] ?? solicitud.estado,
      mensaje: this.mensajeDeSolicitud(solicitud),
      puedeReenviar: solicitud.puedeReenviar,
      reenviadaComo: solicitud.reenviadaComo,
    };
  }

  private mensajeDeSolicitud(solicitud: SolicitudVista): string | null {
    switch (solicitud.estado) {
      case 'Pendiente':
        return `En revisión por el negocio. Respuesta estimada antes del ${formatearFechaHora(solicitud.fechaLimiteRespuesta)} hs.`;
      case 'Vencida':
        return solicitud.reenviadaComo
          ? `No pudimos responderla a tiempo. Ya la reenviaste: es la solicitud N° ${solicitud.reenviadaComo.numero}.`
          : 'No pudimos responderla a tiempo. Podés reenviarla con los mismos datos.';
      case 'Rechazada':
        return [solicitud.motivoRechazo, solicitud.mensajeRechazo]
          .filter(Boolean)
          .join('. ');
      case 'Confirmada':
        return 'El negocio confirmó tu solicitud.';
      default:
        return null;
    }
  }
}
