import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import type { Configuracion } from '../../../config/configuracion';
import { CorreoService } from '../../../integraciones/correo/correo.service';
import {
  plantillaCancelacionConfirmada,
  plantillaPedidoCanceladoPorCliente,
} from '../../../integraciones/correo/plantillas/avisos-pedidos-personalizados.plantilla';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import { NombreEstadoPedido } from '../../pedidos-produccion/pedidos/entities/estado-pedido.entity';
import { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { ETIQUETAS_TIPO_PEDIDO } from '../../pedidos-produccion/solicitudes-negocio/solicitudes.opciones';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { CarritoService } from '../carrito/carrito.service';

/**
 * El cliente cancela un pedido señado: la regla de plazo y de no reintegro la aplica
 * `PedidosService`. Lo que todavía está pagando no se cancela. Después avisa por correo a los Administradores y le confirma la cancelación al cliente.
 */
@Injectable()
export class DesistirPedidoService {
  private readonly logger = new Logger(DesistirPedidoService.name);
  private readonly urlFrontend: string;

  constructor(
    config: ConfigService<{ app: Configuracion }, true>,
    private readonly dataSource: DataSource,
    private readonly carrito: CarritoService,
    private readonly pedidos: PedidosService,
    private readonly usuarios: UsuariosService,
    private readonly correo: CorreoService,
  ) {
    this.urlFrontend = config.get('app', { infer: true }).urlFrontend;
  }

  async desistir(
    usuarioId: string,
    pedidoId: string,
    estadoVisto: NombreEstadoPedido,
  ): Promise<void> {
    const cliente = await this.carrito.clienteActivo(usuarioId);
    const pedido = await this.pedidos.buscarDelCliente(pedidoId, cliente.id);
    if (!pedido) {
      throw new ErrorDeNegocio(
        'No encontramos ese pedido.',
        404,
        'NO_ENCONTRADO',
      );
    }
    // Lo que el cliente todavía está pagando no se cancela: si no paga la seña, se descarta solo.
    if (pedido.estado.nombre === NombreEstadoPedido.PendienteDeSena) {
      throw new ErrorDeNegocio(
        'Este pedido todavía no se pagó: si no pagás la seña, se descarta solo, sin ningún cargo.',
        409,
      );
    }
    const cancelado = await this.dataSource.transaction((manager) =>
      this.pedidos.cancelarPorElCliente(
        manager,
        pedidoId,
        cliente.id,
        usuarioId,
        new Date(),
        estadoVisto,
      ),
    );
    await this.avisar(cancelado);
  }

  /** Los correos no deshacen la cancelación: si alguno falla, queda registrado y se sigue. */
  private async avisar(pedido: Pedido): Promise<void> {
    const persona = pedido.cliente.persona;
    const datos = {
      numeroPedido: pedido.numeroPedido,
      tipo: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
      retiro: pedido.fechaEntregaComprometida,
      montoRetenido: pedido.montoSena,
    };

    if (persona.email) {
      await this.enviar(
        plantillaCancelacionConfirmada({
          ...datos,
          para: persona.email,
          nombre: persona.nombre,
          enlace: `${this.urlFrontend}/mis-pedidos`,
        }),
      );
    }

    const administradores = await this.usuarios.listarAdministradoresActivos();
    if (administradores.length === 0) {
      this.logger.warn(
        `El cliente canceló el pedido N° ${pedido.numeroPedido} y no hay un Administrador con correo para avisarle.`,
      );
      return;
    }
    for (const administrador of administradores) {
      await this.enviar(
        plantillaPedidoCanceladoPorCliente({
          ...datos,
          para: administrador.email,
          nombre: administrador.nombre,
          cliente: `${persona.nombre} ${persona.apellido}`,
          telefono: persona.telefono,
          enlace: `${this.urlFrontend}/panel/pedidos/${pedido.id}`,
        }),
      );
    }
  }

  private async enviar(
    mensaje: Parameters<CorreoService['enviar']>[0],
  ): Promise<void> {
    try {
      await this.correo.enviar(mensaje);
    } catch {
      // CorreoService ya registró el motivo.
      this.logger.warn(
        `No se pudo enviar el aviso de cancelación a ${mensaje.para}.`,
      );
    }
  }
}
