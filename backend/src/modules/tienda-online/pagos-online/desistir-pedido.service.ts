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
import { PagosService } from '../../punto-venta/pagos/pagos.service';
import { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { CarritoService } from '../carrito/carrito.service';
import { PagosOnlineService } from './pagos-online.service';

/**
 * El cliente cancela un pedido confirmado. Si todavía espera la seña, antes de cancelar cierra
 * los cobros que hubiera abiertos (consultando a MercadoPago, por si se pagó y el aviso no
 * llegó): así una seña pagada no se pierde y una orden abierta no se puede pagar después.
 * Si ya está señado, la regla de plazo y de no reintegro la aplica `PedidosService`.
 * Después avisa por correo a los Administradores y le confirma la cancelación al cliente.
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
    private readonly pagos: PagosService,
    private readonly pagosOnline: PagosOnlineService,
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
    if (
      pedido.estado.nombre === NombreEstadoPedido.PendienteDeSena &&
      pedido.solicitud === null
    ) {
      throw new ErrorDeNegocio(
        'Este pedido todavía no se pagó: si no pagás la seña, se descarta solo, sin ningún cargo.',
        409,
      );
    }
    // Un pedido que no espera la seña no se toca: la transacción de abajo da el mensaje que corresponde.
    if (pedido.estado.nombre === NombreEstadoPedido.PendienteDeSena) {
      for (const pago of await this.pagos.pendientesDelPedido(pedidoId)) {
        await this.pagosOnline.cerrarSiAbandonado(pago);
      }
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
    // Solo se cancela si el estado era el que vio el cliente: con eso se sabe si estaba señado.
    await this.avisar(cancelado, estadoVisto === NombreEstadoPedido.Senado);
  }

  /** Los correos no deshacen la cancelación: si alguno falla, queda registrado y se sigue. */
  private async avisar(pedido: Pedido, conSena: boolean): Promise<void> {
    const persona = pedido.cliente.persona;
    const datos = {
      numeroPedido: pedido.numeroPedido,
      tipo: ETIQUETAS_TIPO_PEDIDO[pedido.tipoPedido],
      retiro: pedido.fechaEntregaComprometida,
      conSena,
      montoRetenido: conSena ? pedido.montoSena : 0,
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
