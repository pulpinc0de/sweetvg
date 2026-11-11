import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  IsNull,
  MoreThanOrEqual,
  Not,
  Repository,
} from 'typeorm';
import type { Cliente } from '../../clientes/entities/cliente.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import type {
  FormaTorta,
  RellenoTorta,
  SaborTorta,
  TamanoTorta,
} from '../pedidos/entities/piso-torta.entity';
import { PisoTorta } from '../pedidos/entities/piso-torta.entity';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import { PedidosService } from '../pedidos/pedidos.service';
import { ItemSolicitud } from './entities/item-solicitud.entity';
import {
  EstadoSolicitud,
  SolicitudPedidoOnline,
  type Cubierta,
  type TipoPedido,
} from './entities/solicitud-pedido-online.entity';

/** Lo que hace falta para registrar una solicitud ya validada y calculada. */
export interface DatosDeSolicitud {
  clienteId: string;
  tipoPedido: TipoPedido;
  cubierta: Cubierta | null;
  tematica: string | null;
  dedicatoria: string | null;
  fechaSolicitud: Date;
  fechaRetiroSolicitada: Date;
  fechaLimiteRespuesta: Date;
  imagenesReferencia: string[];
  /** Si es el reenvío de una solicitud vencida, cuál era. */
  solicitudOriginalId?: string | null;
  pisos: {
    numeroPiso: number;
    forma: FormaTorta;
    formaPersonalizada: string | null;
    tamano: TamanoTorta;
    pesoKg: number;
    sabor: SaborTorta;
    saborPersonalizado: string | null;
    relleno: RellenoTorta;
    rellenoPersonalizado: string | null;
  }[];
  items: {
    productoId: string;
    modalidadId: string;
    cantidad: number;
    precioUnitarioVigente: number;
  }[];
}

/**
 * Las solicitudes que todavía cuentan para el límite de pedidos personalizados del cliente. Una
 * solicitud confirmada ya es un pedido, que se cuenta aparte mientras siga en curso.
 */
const ESTADOS_ACTIVOS: EstadoSolicitud[] = [EstadoSolicitud.Pendiente];

const RELACIONES_COMPLETAS = {
  items: { producto: true, modalidad: true },
  pisos: true,
} as const;

/**
 * Las solicitudes de pedido online desde el lado del negocio: guardarlas, buscarlas y contarlas.
 * Quien las crea (la tienda) valida y calcula; acá solo se persiste.
 */
@Injectable()
export class SolicitudesNegocioService {
  constructor(
    @InjectRepository(SolicitudPedidoOnline)
    private readonly solicitudes: Repository<SolicitudPedidoOnline>,
    private readonly pedidos: PedidosService,
  ) {}

  /**
   * Frena a quien quiera registrar otra solicitud del mismo cliente al mismo tiempo, hasta que
   * termine la transacción: así dos pedidos simultáneos no pasan el límite de solicitudes activas.
   */
  async bloquearAlCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `solicitud:${clienteId}`,
    ]);
  }

  /** Cuántos pedidos personalizados tiene en curso el cliente: solicitudes pendientes y pedidos sin entregar ni cancelar. */
  async contarActivasDelCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<number> {
    const [solicitudes, pedidos] = await Promise.all([
      manager.getRepository(SolicitudPedidoOnline).count({
        where: { cliente: { id: clienteId }, estado: In(ESTADOS_ACTIVOS) },
      }),
      this.pedidos.contarActivosDelCliente(manager, clienteId),
    ]);
    return solicitudes + pedidos;
  }

  /** Guarda la solicitud con sus pisos e ítems, en estado "Pendiente". */
  async registrar(
    manager: EntityManager,
    datos: DatosDeSolicitud,
  ): Promise<SolicitudPedidoOnline> {
    const repositorio = manager.getRepository(SolicitudPedidoOnline);
    const solicitud = repositorio.create({
      tipoPedido: datos.tipoPedido,
      cubierta: datos.cubierta,
      tematica: datos.tematica,
      dedicatoria: datos.dedicatoria,
      fechaSolicitud: datos.fechaSolicitud,
      fechaRetiroSolicitada: datos.fechaRetiroSolicitada,
      fechaLimiteRespuesta: datos.fechaLimiteRespuesta,
      imagenesReferencia: datos.imagenesReferencia,
      estado: EstadoSolicitud.Pendiente,
      cliente: { id: datos.clienteId } as Cliente,
      solicitudOriginal: datos.solicitudOriginalId
        ? ({ id: datos.solicitudOriginalId } as SolicitudPedidoOnline)
        : null,
      items: datos.items.map((item) =>
        manager.getRepository(ItemSolicitud).create({
          cantidad: item.cantidad,
          precioUnitarioVigente: item.precioUnitarioVigente,
          producto: { id: item.productoId } as Producto,
          modalidad: { id: item.modalidadId } as ModalidadProducto,
        }),
      ),
      pisos: datos.pisos.map((piso) =>
        manager.getRepository(PisoTorta).create(piso),
      ),
    });
    const guardada = await repositorio.save(solicitud);
    return repositorio.findOneOrFail({
      where: { id: guardada.id },
      relations: RELACIONES_COMPLETAS,
      order: { pisos: { numeroPiso: 'ASC' } },
    });
  }

  /**
   * Pasa a "Vencida" las solicitudes pendientes cuyo plazo de respuesta ya terminó y devuelve
   * solo las que cambió en esta corrida (con su cliente y su correo), así cada una se avisa una
   * sola vez aunque el proceso corra seguido. Es una acción automática: no tiene usuario.
   */
  async marcarVencidas(ahora: Date): Promise<SolicitudPedidoOnline[]> {
    const resultado = await this.solicitudes
      .createQueryBuilder()
      .update(SolicitudPedidoOnline)
      .set({ estado: EstadoSolicitud.Vencida })
      .where('"estado" = :pendiente AND "fechaLimiteRespuesta" < :ahora', {
        pendiente: EstadoSolicitud.Pendiente,
        ahora,
      })
      .returning('id')
      .execute();
    const ids = (resultado.raw as { id: string }[]).map((fila) => fila.id);
    if (ids.length === 0) return [];
    return this.solicitudes.find({
      where: { id: In(ids) },
      relations: { cliente: { persona: true } },
      order: { fechaSolicitud: 'ASC' },
    });
  }

  /** Una solicitud del cliente dentro de una transacción en curso. Las de otros clientes no se encuentran. */
  buscarDelClienteEn(
    manager: EntityManager,
    id: string,
    clienteId: string,
  ): Promise<SolicitudPedidoOnline | null> {
    return manager.getRepository(SolicitudPedidoOnline).findOne({
      where: { id, cliente: { id: clienteId } },
    });
  }

  /** Si la solicitud ya fue reenviada (una vencida se reenvía una sola vez). */
  async fueReenviada(manager: EntityManager, id: string): Promise<boolean> {
    return (
      (await manager.getRepository(SolicitudPedidoOnline).count({
        where: { solicitudOriginal: { id } },
      })) > 0
    );
  }

  /** Para cada solicitud ya reenviada del cliente, la nueva solicitud con la que se reenvió. */
  async reenviosDelCliente(
    clienteId: string,
  ): Promise<Map<string, { id: string; numero: number }>> {
    const reenvios = await this.solicitudes.find({
      where: {
        cliente: { id: clienteId },
        solicitudOriginal: Not(IsNull()),
      },
      relations: { solicitudOriginal: true },
    });
    return new Map(
      reenvios.flatMap((nueva) =>
        nueva.solicitudOriginal
          ? [
              [
                nueva.solicitudOriginal.id,
                { id: nueva.id, numero: nueva.numeroSolicitud },
              ] as const,
            ]
          : [],
      ),
    );
  }

  /** Las solicitudes pendientes que todavía están en plazo, de la que se envió antes a la que se envió después. */
  listarPendientesEnPlazo(ahora: Date): Promise<SolicitudPedidoOnline[]> {
    return this.solicitudes.find({
      where: {
        estado: EstadoSolicitud.Pendiente,
        fechaLimiteRespuesta: MoreThanOrEqual(ahora),
      },
      relations: { cliente: { persona: true } },
      order: { fechaSolicitud: 'ASC' },
    });
  }

  /** Una solicitud con todo lo que hace falta para revisarla: cliente, pisos y productos. */
  buscarCompleta(id: string): Promise<SolicitudPedidoOnline | null> {
    return this.solicitudes.findOne({
      where: { id },
      relations: {
        cliente: { persona: true },
        items: { producto: true, modalidad: true },
        pisos: true,
      },
      order: { pisos: { numeroPiso: 'ASC' } },
    });
  }

  /**
   * Toma la solicitud para procesarla y frena a cualquier otro que quiera hacerlo al mismo tiempo
   * hasta que termine la transacción. Devuelve null si ya no está pendiente (alguien más la procesó).
   */
  async tomarPendiente(
    manager: EntityManager,
    id: string,
  ): Promise<SolicitudPedidoOnline | null> {
    const solicitud = await manager
      .getRepository(SolicitudPedidoOnline)
      .findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
    return solicitud?.estado === EstadoSolicitud.Pendiente ? solicitud : null;
  }

  /** La solicitud queda confirmada por este usuario y a esta hora. */
  async marcarConfirmada(
    manager: EntityManager,
    id: string,
    usuarioId: string,
    ahora: Date,
  ): Promise<void> {
    await manager.getRepository(SolicitudPedidoOnline).update(id, {
      estado: EstadoSolicitud.Confirmada,
      procesadaPor: { id: usuarioId } as Usuario,
      fechaProcesamiento: ahora,
    });
  }

  /** La solicitud queda rechazada, con su motivo, por este usuario y a esta hora. */
  async marcarRechazada(
    manager: EntityManager,
    id: string,
    datos: {
      usuarioId: string;
      ahora: Date;
      motivo: string;
      mensaje: string | null;
    },
  ): Promise<void> {
    await manager.getRepository(SolicitudPedidoOnline).update(id, {
      estado: EstadoSolicitud.Rechazada,
      procesadaPor: { id: datos.usuarioId } as Usuario,
      fechaProcesamiento: datos.ahora,
      motivoRechazo: datos.motivo,
      mensajeRechazo: datos.mensaje,
    });
  }

  /** Las solicitudes de un cliente, de la más reciente a la más antigua. */
  listarDelCliente(clienteId: string): Promise<SolicitudPedidoOnline[]> {
    return this.solicitudes.find({
      where: { cliente: { id: clienteId } },
      relations: RELACIONES_COMPLETAS,
      order: {
        fechaSolicitud: 'DESC',
        items: { producto: { nombre: 'ASC' } },
        pisos: { numeroPiso: 'ASC' },
      },
    });
  }

  /** Una solicitud del cliente. Las de otros clientes no se encuentran. */
  buscarDelCliente(
    id: string,
    clienteId: string,
  ): Promise<SolicitudPedidoOnline | null> {
    return this.solicitudes.findOne({
      where: { id, cliente: { id: clienteId } },
      relations: RELACIONES_COMPLETAS,
      order: {
        items: { producto: { nombre: 'ASC' } },
        pisos: { numeroPiso: 'ASC' },
      },
    });
  }
}
