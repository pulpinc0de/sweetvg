import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Configuracion } from '../../../config/configuracion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import {
  plantillaSolicitudesVencidasParaAdministrador,
  plantillaSolicitudVencida,
} from '../../../integraciones/correo/plantillas/solicitud-vencida.plantilla';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { SolicitudPedidoOnline } from './entities/solicitud-pedido-online.entity';
import { SolicitudesNegocioService } from './solicitudes-negocio.service';

const ETIQUETAS_TIPO: Record<string, string> = {
  Torta: 'Torta personalizada',
  MesaDulce: 'Mesa dulce',
  TortaConMesaDulce: 'Torta con mesa dulce',
};

/**
 * Vencimiento de las solicitudes que el negocio no respondió a tiempo: las pasa a "Vencida",
 * le avisa a cada cliente por correo (puede reenviarla) y le manda al Administrador un solo
 * correo con todas las que vencieron en la corrida. Si un correo falla, la solicitud queda
 * vencida igual y el resto de los avisos sigue.
 */
@Injectable()
export class VencimientoDeSolicitudesService {
  private readonly logger = new Logger(VencimientoDeSolicitudesService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly solicitudes: SolicitudesNegocioService,
    private readonly usuarios: UsuariosService,
    private readonly correo: CorreoService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** Vence las solicitudes sin respuesta y avisa. Devuelve cuántas venció. */
  async vencerSolicitudesSinRespuesta(ahora = new Date()): Promise<number> {
    const vencidas = await this.solicitudes.marcarVencidas(ahora);
    if (vencidas.length === 0) return 0;

    for (const solicitud of vencidas) {
      await this.avisarAlCliente(solicitud);
    }
    await this.avisarAlAdministrador(vencidas);
    return vencidas.length;
  }

  private async avisarAlCliente(
    solicitud: SolicitudPedidoOnline,
  ): Promise<void> {
    const persona = solicitud.cliente.persona;
    if (!persona.email) return;
    try {
      await this.correo.enviar(
        plantillaSolicitudVencida({
          para: persona.email,
          nombre: persona.nombre,
          numeroSolicitud: solicitud.numeroSolicitud,
          enlace: `${this.urlFrontend}/mis-pedidos`,
        }),
      );
    } catch {
      // CorreoService ya registró el motivo; la solicitud queda vencida igual.
      this.logger.warn(
        `No se pudo avisar al cliente que la solicitud N° ${solicitud.numeroSolicitud} venció.`,
      );
    }
  }

  private async avisarAlAdministrador(
    vencidas: SolicitudPedidoOnline[],
  ): Promise<void> {
    const administradores = await this.usuarios.listarAdministradoresActivos();
    if (administradores.length === 0) {
      this.logger.warn(
        `Vencieron ${vencidas.length} solicitudes y no hay un Administrador con correo para avisarle.`,
      );
      return;
    }
    const resumen = vencidas.map((s) => ({
      numeroSolicitud: s.numeroSolicitud,
      cliente: `${s.cliente.persona.nombre} ${s.cliente.persona.apellido}`,
      tipo: ETIQUETAS_TIPO[s.tipoPedido] ?? s.tipoPedido,
      fechaRetiro: s.fechaRetiroSolicitada,
    }));
    for (const administrador of administradores) {
      try {
        await this.correo.enviar(
          plantillaSolicitudesVencidasParaAdministrador({
            para: administrador.email,
            nombre: administrador.nombre,
            solicitudes: resumen,
          }),
        );
      } catch {
        this.logger.warn(
          'No se pudo avisar a un Administrador que vencieron solicitudes.',
        );
      }
    }
  }
}
