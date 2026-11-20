import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import type { Configuracion } from '../../../config/configuracion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import { plantillaPedidoListo } from '../../../integraciones/correo/plantillas/saldo-pedido.plantilla';
import { NombreRol } from '../../seguridad-acceso/empleados/entities/rol.entity';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { PedidosService } from './pedidos.service';

/**
 * El aviso al cliente cuando su pedido está listo para retirar. Si tiene cuenta en la tienda y le
 * queda saldo, el correo trae el enlace para pagarlo online; si no, lo paga al retirar.
 */
@Injectable()
export class AvisoPedidoListoService {
  private readonly logger = new Logger(AvisoPedidoListoService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly pedidos: PedidosService,
    private readonly usuarios: UsuariosService,
    private readonly correo: CorreoService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  /** Manda el aviso. Si falla, el pedido igual queda listo: el aviso no deshace nada. */
  async avisar(pedidoId: string): Promise<void> {
    try {
      const manager = this.dataSource.manager;
      const pedido = await this.pedidos.cargarCompleto(manager, pedidoId);
      const persona = pedido.cliente.persona;
      if (!persona.email) return;
      const saldo = await this.pedidos.saldoPendiente(manager, pedidoId);
      const usuario = await this.usuarios.buscarPorPersonaId(persona.id);
      const conCuenta =
        usuario?.activo === true && usuario.rol.nombre === NombreRol.Cliente;
      await this.correo.enviar(
        plantillaPedidoListo({
          para: persona.email,
          nombre: persona.nombre,
          numeroPedido: pedido.numeroPedido,
          retiro: pedido.fechaEntregaComprometida,
          saldoPendiente: saldo,
          enlace: conCuenta ? `${this.urlFrontend}/pedido/${pedido.id}` : null,
        }),
      );
    } catch (error) {
      this.logger.warn(
        `No se pudo avisar al cliente que el pedido ${pedidoId} está listo. El pedido ya quedó listo.`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
