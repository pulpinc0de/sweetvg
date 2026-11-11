import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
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

/** Las solicitudes que todavía cuentan para el límite de pedidos personalizados del cliente. */
const ESTADOS_ACTIVOS: EstadoSolicitud[] = [
  EstadoSolicitud.Pendiente,
  EstadoSolicitud.Confirmada,
];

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

  /** Cuántas solicitudes del cliente siguen en curso (pendientes o confirmadas). */
  contarActivasDelCliente(
    manager: EntityManager,
    clienteId: string,
  ): Promise<number> {
    return manager.getRepository(SolicitudPedidoOnline).count({
      where: { cliente: { id: clienteId }, estado: In(ESTADOS_ACTIVOS) },
    });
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
