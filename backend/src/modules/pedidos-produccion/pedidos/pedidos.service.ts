import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Not, Repository, In } from 'typeorm';
import type { Cliente } from '../../clientes/entities/cliente.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import type { SolicitudPedidoOnline } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { CambioEstadoPedido } from './entities/cambio-estado-pedido.entity';
import { DetallePedido } from './entities/detalle-pedido.entity';
import {
  EstadoPedido,
  NombreEstadoPedido,
} from './entities/estado-pedido.entity';
import { EstimacionCostoTorta } from './entities/estimacion-costo-torta.entity';
import { CanalOrigenPedido, Pedido } from './entities/pedido.entity';
import { PisoTorta } from './entities/piso-torta.entity';

/** Lo que el negocio suma al precio base de una torta al confirmar la solicitud. */
export interface DatosDeEstimacion {
  costoDiseno: number;
  descripcionInsumosEspeciales: string | null;
  montoInsumosEspeciales: number;
  horasManoObra: number;
  valorHoraAplicado: number;
}

/** Lo que hace falta para crear el pedido de una solicitud que el negocio confirmó. */
export interface DatosNuevoPedido {
  /** La solicitud, con su cliente, sus productos de mesa dulce y sus pisos. */
  solicitud: SolicitudPedidoOnline;
  montoTotal: number;
  montoSena: number;
  porcentajeSena: number;
  fechaLimiteSena: Date;
  notaParaCliente: string | null;
  /** Solo si el pedido incluye una torta. */
  estimacion: DatosDeEstimacion | null;
  /** Quién confirmó la solicitud. */
  usuarioId: string;
  ahora: Date;
}

/** Los estados en los que un pedido sigue en curso: cuenta para el límite de pedidos del cliente. */
const ESTADOS_TERMINADOS: NombreEstadoPedido[] = [
  NombreEstadoPedido.Entregado,
  NombreEstadoPedido.Cancelado,
];

/** Los pedidos personalizados: su creación, su estado y su consulta. */
@Injectable()
export class PedidosService {
  constructor(
    @InjectRepository(Pedido) private readonly pedidos: Repository<Pedido>,
  ) {}

  /**
   * Crea el pedido "Pendiente de Seña" de una solicitud confirmada, con los datos de la solicitud
   * sin cambios (pisos, mesa dulce, imágenes), la estimación y el registro del primer estado.
   */
  async crearDesdeSolicitud(
    manager: EntityManager,
    datos: DatosNuevoPedido,
  ): Promise<Pedido> {
    const { solicitud, ahora } = datos;
    const estado = await this.estado(
      manager,
      NombreEstadoPedido.PendienteDeSena,
    );
    const repositorio = manager.getRepository(Pedido);

    const pedido = repositorio.create({
      fechaPedido: ahora,
      fechaEntregaComprometida: solicitud.fechaRetiroSolicitada,
      canalOrigen: CanalOrigenPedido.Online,
      tipoPedido: solicitud.tipoPedido,
      cubierta: solicitud.cubierta,
      tematica: solicitud.tematica,
      dedicatoria: solicitud.dedicatoria,
      notasProduccion: null,
      imagenesReferencia: solicitud.imagenesReferencia,
      montoTotal: datos.montoTotal,
      porcentajeSena: datos.porcentajeSena,
      montoSena: datos.montoSena,
      fechaLimiteSena: datos.fechaLimiteSena,
      fechaAcreditacionSena: null,
      notaParaCliente: datos.notaParaCliente,
      motivoCancelacion: null,
      cliente: { id: solicitud.cliente.id } as Cliente,
      estado,
      solicitud: { id: solicitud.id } as SolicitudPedidoOnline,
      detalles: solicitud.items.map((item) =>
        manager.getRepository(DetallePedido).create({
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitarioVigente,
          producto: { id: item.producto.id } as Producto,
          modalidad: { id: item.modalidad.id } as ModalidadProducto,
        }),
      ),
      pisos: solicitud.pisos.map((piso) =>
        manager.getRepository(PisoTorta).create({
          numeroPiso: piso.numeroPiso,
          forma: piso.forma,
          formaPersonalizada: piso.formaPersonalizada,
          tamano: piso.tamano,
          pesoKg: piso.pesoKg,
          sabor: piso.sabor,
          saborPersonalizado: piso.saborPersonalizado,
          relleno: piso.relleno,
          rellenoPersonalizado: piso.rellenoPersonalizado,
        }),
      ),
    });
    const guardado = await repositorio.save(pedido);

    if (datos.estimacion) {
      await manager.getRepository(EstimacionCostoTorta).save(
        manager.getRepository(EstimacionCostoTorta).create({
          ...datos.estimacion,
          fechaHora: ahora,
          pedido: { id: guardado.id } as Pedido,
          usuario: { id: datos.usuarioId } as Usuario,
        }),
      );
    }
    await this.registrarCambioDeEstado(
      manager,
      guardado.id,
      estado,
      datos.usuarioId,
      ahora,
    );
    return guardado;
  }

  /** Cuántos pedidos del cliente siguen en curso (todavía no se entregaron ni se cancelaron). */
  contarActivosDelCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<number> {
    return manager.getRepository(Pedido).count({
      where: {
        cliente: { id: clienteId },
        estado: { nombre: Not(In(ESTADOS_TERMINADOS)) },
      },
    });
  }

  /** El pedido de una solicitud, si ya se confirmó. */
  buscarDeSolicitud(solicitudId: string): Promise<Pedido | null> {
    return this.pedidos.findOne({
      where: { solicitud: { id: solicitudId } },
      relations: { estado: true },
    });
  }

  private estado(
    manager: EntityManager,
    nombre: NombreEstadoPedido,
  ): Promise<EstadoPedido> {
    return manager.getRepository(EstadoPedido).findOneByOrFail({ nombre });
  }

  /** Deja anotado a qué estado pasó el pedido, cuándo y quién (sin usuario si fue el sistema). */
  private async registrarCambioDeEstado(
    manager: EntityManager,
    pedidoId: string,
    estado: EstadoPedido,
    usuarioId: string | null,
    ahora: Date,
  ): Promise<void> {
    const repositorio = manager.getRepository(CambioEstadoPedido);
    await repositorio.save(
      repositorio.create({
        fechaHora: ahora,
        pedido: { id: pedidoId } as Pedido,
        estado,
        usuario: usuarioId ? ({ id: usuarioId } as Usuario) : null,
      }),
    );
  }
}
