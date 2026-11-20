import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  And,
  Brackets,
  EntityManager,
  In,
  IsNull,
  LessThan,
  LessThanOrEqual,
  MoreThan,
  Repository,
} from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import {
  escaparBusqueda,
  registrosASaltear,
} from '../../../common/utils/paginacion';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import type { Venta } from '../ventas/entities/venta.entity';
import { MedioPago, NombreMedioPago } from './entities/medio-pago.entity';
import { EstadoPago, Pago, TipoPago } from './entities/pago.entity';

/** Lo que se puede pedir al buscar cobros de pedidos. */
export interface CriterioCobrosDePedidos {
  numero?: number;
  cliente?: string;
  desde?: string;
  hasta?: string;
  concepto?: TipoPago;
  pagina: number;
  limite: number;
}

const DIA_LOCAL_DEL_PAGO = `(pago.fechaHora AT TIME ZONE 'America/Argentina/Buenos_Aires')::date`;

@Injectable()
export class PagosService {
  constructor(
    @InjectRepository(Pago) private readonly pagos: Repository<Pago>,
  ) {}

  /**
   * Deja listo el pago online (billetera virtual) por el total de la venta. Cada venta tiene un
   * solo pago: si el cliente reintenta después de un rechazo, se reabre el mismo.
   */
  async prepararPagoOnline(
    manager: EntityManager,
    venta: Venta,
  ): Promise<Pago> {
    const repositorio = manager.getRepository(Pago);
    const existente = await repositorio.findOne({
      where: { venta: { id: venta.id } },
    });
    if (existente?.estado === EstadoPago.Completado) {
      throw new ErrorDeNegocio('Esta compra ya fue pagada.', 409);
    }

    const medio = await manager
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: NombreMedioPago.BilleteraVirtual });
    const pago =
      existente ??
      repositorio.create({
        tipo: TipoPago.Total,
        medioPago: medio,
        venta: { id: venta.id } as Venta,
      });
    pago.monto = venta.montoTotal;
    pago.estado = EstadoPago.PendienteConfirmacion;
    pago.fechaHora = new Date();
    return repositorio.save(pago);
  }

  /**
   * Deja listo el pago online de la seña del pedido, por el monto de la seña. Cada pedido tiene una
   * sola seña: si el cliente reintenta después de un rechazo, o antes de terminar un intento, se
   * reabre la misma. El pedido tiene que estar bloqueado en la transacción para que dos intentos
   * simultáneos no creen dos señas.
   */
  async prepararPagoSena(
    manager: EntityManager,
    pedido: Pick<Pedido, 'id' | 'montoSena'>,
  ): Promise<Pago> {
    const repositorio = manager.getRepository(Pago);
    const existente = await repositorio.findOne({
      where: { pedido: { id: pedido.id }, tipo: TipoPago.Sena },
    });
    if (existente?.estado === EstadoPago.Completado) {
      throw new ErrorDeNegocio('La seña de este pedido ya fue pagada.', 409);
    }

    const medio = await manager
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: NombreMedioPago.BilleteraVirtual });
    const pago =
      existente ??
      repositorio.create({
        tipo: TipoPago.Sena,
        medioPago: medio,
        pedido: { id: pedido.id } as Pedido,
      });
    pago.monto = pedido.montoSena;
    pago.estado = EstadoPago.PendienteConfirmacion;
    pago.fechaHora = new Date();
    return repositorio.save(pago);
  }

  /**
   * Deja listo el pago online del saldo del pedido por el monto que falta pagar. Si el cliente ya
   * lo había intentado (en curso o rechazado), se reabre el mismo pago. El pedido tiene que estar
   * bloqueado en la transacción para que dos intentos simultáneos no creen dos pagos.
   */
  async prepararPagoSaldoOnline(
    manager: EntityManager,
    pedidoId: string,
    monto: number,
  ): Promise<Pago> {
    const repositorio = manager.getRepository(Pago);
    const medio = await manager
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: NombreMedioPago.BilleteraVirtual });
    const existente = await repositorio.findOne({
      where: {
        pedido: { id: pedidoId },
        tipo: TipoPago.Saldo,
        medioPago: { id: medio.id },
        estado: In([EstadoPago.PendienteConfirmacion, EstadoPago.Rechazado]),
      },
    });
    const pago =
      existente ??
      repositorio.create({
        tipo: TipoPago.Saldo,
        medioPago: medio,
        pedido: { id: pedidoId } as Pedido,
      });
    pago.monto = monto;
    pago.estado = EstadoPago.PendienteConfirmacion;
    pago.fechaHora = new Date();
    return repositorio.save(pago);
  }

  /**
   * Registra un cobro hecho en el mostrador (la seña o el saldo de un pedido). El dinero lo recibe
   * el operador por fuera: acá queda asentado, ya completado, con lo que entregó el cliente si
   * pagó en efectivo.
   */
  async registrarCobroPresencial(
    manager: EntityManager,
    datos: {
      pedidoId: string;
      tipo: typeof TipoPago.Sena | typeof TipoPago.Saldo;
      monto: number;
      medio: NombreMedioPago;
      montoRecibido: number | null;
      comprobante: string | null;
      ahora: Date;
    },
  ): Promise<Pago> {
    const medio = await manager
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: datos.medio });
    const repositorio = manager.getRepository(Pago);
    return repositorio.save(
      repositorio.create({
        monto: datos.monto,
        fechaHora: datos.ahora,
        tipo: datos.tipo,
        estado: EstadoPago.Completado,
        comprobante: datos.comprobante,
        idOperacionExterno: null,
        montoRecibido: datos.montoRecibido,
        medioPago: medio,
        pedido: { id: datos.pedidoId } as Pedido,
      }),
    );
  }

  /** El pago de una venta del mostrador, ya cobrado y completado. */
  async registrarPagoDeVenta(
    manager: EntityManager,
    datos: {
      ventaId: string;
      monto: number;
      medio: NombreMedioPago;
      montoRecibido: number | null;
      comprobante: string | null;
      ahora: Date;
    },
  ): Promise<Pago> {
    const medio = await manager
      .getRepository(MedioPago)
      .findOneByOrFail({ nombre: datos.medio });
    const repositorio = manager.getRepository(Pago);
    return repositorio.save(
      repositorio.create({
        monto: datos.monto,
        fechaHora: datos.ahora,
        tipo: TipoPago.Total,
        estado: EstadoPago.Completado,
        comprobante: datos.comprobante,
        idOperacionExterno: null,
        montoRecibido: datos.montoRecibido,
        medioPago: medio,
        venta: { id: datos.ventaId } as Venta,
      }),
    );
  }

  /** El pago de la venta con su cierre, bloqueado hasta que termine la transacción. */
  bloquearDeVenta(
    manager: EntityManager,
    ventaId: string,
  ): Promise<Pago | null> {
    return manager
      .getRepository(Pago)
      .createQueryBuilder('pago')
      .leftJoinAndSelect('pago.cierreCaja', 'cierre')
      .setLock('pessimistic_write', undefined, ['pago'])
      .where('pago.ventaId = :ventaId', { ventaId })
      .getOne();
  }

  /**
   * Los cobros completados que todavía no entraron en ningún cierre, hechos con los medios dados.
   * Quedan bloqueados hasta que termine la transacción, así una anulación o un segundo cierre no
   * se cruzan con este. Se leen de nuevo después de bloquearlos para ver el estado actual de sus
   * ventas (una venta anulada justo antes ya figura como anulada).
   */
  async tomarCobrosSinCierre(
    manager: EntityManager,
    medios: readonly NombreMedioPago[],
  ): Promise<Pago[]> {
    const bloqueados = await manager
      .getRepository(Pago)
      .createQueryBuilder('pago')
      .innerJoin('pago.medioPago', 'medio')
      .select('pago.id')
      .setLock('pessimistic_write', undefined, ['pago'])
      .where('pago.estado = :estado', { estado: EstadoPago.Completado })
      .andWhere('pago.cierreCajaId IS NULL')
      .andWhere('medio.nombre IN (:...medios)', { medios })
      .getMany();
    if (bloqueados.length === 0) return [];
    return manager.getRepository(Pago).find({
      where: { id: In(bloqueados.map((p) => p.id)), cierreCaja: IsNull() },
      relations: { medioPago: true, venta: true, pedido: true },
      order: { fechaHora: 'ASC' },
    });
  }

  /** Anota en qué cierre quedaron consolidados los cobros. */
  async asignarCierre(
    manager: EntityManager,
    pagoIds: string[],
    cierreId: string,
  ): Promise<void> {
    if (pagoIds.length === 0) return;
    await manager
      .getRepository(Pago)
      .update({ id: In(pagoIds) }, { cierreCaja: { id: cierreId } });
  }

  /** Los cobros que consolidó un cierre, con su medio y su venta o su pedido. */
  delCierre(cierreId: string): Promise<Pago[]> {
    return this.pagos.find({
      where: { cierreCaja: { id: cierreId } },
      relations: { medioPago: true, venta: true, pedido: true },
      order: { fechaHora: 'ASC' },
    });
  }

  /** Los pagos online (billetera virtual) completados en el intervalo (desde, hasta]. */
  onlineEntre(desde: Date | null, hasta: Date): Promise<Pago[]> {
    return this.pagos.find({
      where: {
        estado: EstadoPago.Completado,
        medioPago: { nombre: NombreMedioPago.BilleteraVirtual },
        fechaHora: desde
          ? And(MoreThan(desde), LessThanOrEqual(hasta))
          : LessThanOrEqual(hasta),
      },
    });
  }

  /**
   * Los cobros acreditados de pedidos personalizados (señas y saldos, online o en el local), del
   * más reciente al más antiguo, con su medio, su pedido y el cliente.
   */
  async buscarCobrosDePedidos(
    criterio: CriterioCobrosDePedidos,
  ): Promise<{ filas: Pago[]; total: number }> {
    const consulta = this.pagos
      .createQueryBuilder('pago')
      .innerJoinAndSelect('pago.medioPago', 'medio')
      .innerJoinAndSelect('pago.pedido', 'pedido')
      .innerJoinAndSelect('pedido.cliente', 'cliente')
      .innerJoinAndSelect('cliente.persona', 'persona')
      .where('pago.estado = :completado', {
        completado: EstadoPago.Completado,
      });
    if (criterio.numero !== undefined) {
      consulta.andWhere('pedido.numeroPedido = :numero', {
        numero: criterio.numero,
      });
    }
    if (criterio.concepto) {
      consulta.andWhere('pago.tipo = :concepto', {
        concepto: criterio.concepto,
      });
    }
    if (criterio.desde) {
      consulta.andWhere(`${DIA_LOCAL_DEL_PAGO} >= :desde`, {
        desde: criterio.desde,
      });
    }
    if (criterio.hasta) {
      consulta.andWhere(`${DIA_LOCAL_DEL_PAGO} <= :hasta`, {
        hasta: criterio.hasta,
      });
    }
    if (criterio.cliente) {
      consulta.andWhere(
        new Brackets((condiciones) =>
          condiciones
            .where('persona.nombre ILIKE :texto')
            .orWhere('persona.apellido ILIKE :texto')
            .orWhere("(persona.nombre || ' ' || persona.apellido) ILIKE :texto")
            .orWhere('persona.telefono ILIKE :texto'),
        ),
        { texto: `%${escaparBusqueda(criterio.cliente)}%` },
      );
    }
    const [filas, total] = await consulta
      .orderBy('pago.fechaHora', 'DESC')
      .skip(registrosASaltear(criterio.pagina, criterio.limite))
      .take(criterio.limite)
      .getManyAndCount();
    return { filas, total };
  }

  /** Todos los pagos del pedido, con su medio, del más viejo al más nuevo. */
  delPedido(
    pedidoId: string,
    manager: EntityManager = this.pagos.manager,
  ): Promise<Pago[]> {
    return manager.getRepository(Pago).find({
      where: { pedido: { id: pedidoId } },
      relations: { medioPago: true },
      order: { fechaHora: 'ASC' },
    });
  }

  /** Anota la orden de la billetera virtual con la que se está cobrando este pago. */
  async registrarOrdenExterna(
    pagoId: string,
    idOperacionExterno: string,
  ): Promise<void> {
    await this.pagos.update(pagoId, { idOperacionExterno });
  }

  /** El pago con su venta o su pedido, bloqueado hasta que termine la transacción (evita confirmarlo dos veces). */
  buscarBloqueado(manager: EntityManager, id: string): Promise<Pago | null> {
    return manager
      .getRepository(Pago)
      .createQueryBuilder('pago')
      .leftJoinAndSelect('pago.venta', 'venta')
      .leftJoinAndSelect('pago.pedido', 'pedido')
      .setLock('pessimistic_write', undefined, ['pago'])
      .where('pago.id = :id', { id })
      .getOne();
  }

  async completar(
    manager: EntityManager,
    pago: Pago,
    idOperacionExterno: string,
  ): Promise<void> {
    await manager.getRepository(Pago).update(pago.id, {
      estado: EstadoPago.Completado,
      fechaHora: new Date(),
      idOperacionExterno,
      comprobante: `Orden de MercadoPago N° ${idOperacionExterno}`,
    });
  }

  /** Los pagos del pedido que siguen esperando la confirmación de la billetera virtual. */
  pendientesDelPedido(pedidoId: string): Promise<Pago[]> {
    return this.pagos.find({
      where: {
        pedido: { id: pedidoId },
        estado: EstadoPago.PendienteConfirmacion,
      },
    });
  }

  /** Un pago por su identificador, o null si no existe. */
  buscarPorId(id: string): Promise<Pago | null> {
    return this.pagos.findOneBy({ id });
  }

  /**
   * Los pagos online que siguen esperando confirmación desde antes del momento dado: los más
   * viejos primero y de a tandas, para que una corrida no tarde demasiado.
   */
  pendientesDeConfirmarAntesDe(limite: Date, maximo: number): Promise<Pago[]> {
    return this.pagos.find({
      where: {
        estado: EstadoPago.PendienteConfirmacion,
        fechaHora: LessThan(limite),
      },
      order: { fechaHora: 'ASC' },
      take: maximo,
    });
  }

  /**
   * Borra los pagos sin completar de un pedido que se descarta porque nunca se pagó. Si alguno se
   * completó (el dinero se cobró), no borra nada y devuelve falso: ese pedido no se puede descartar.
   */
  async eliminarSinCompletarDelPedido(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<boolean> {
    const repositorio = manager.getRepository(Pago);
    const pagos = await repositorio.find({
      where: { pedido: { id: pedidoId } },
    });
    if (pagos.some((pago) => pago.estado === EstadoPago.Completado)) {
      return false;
    }
    if (pagos.length > 0) {
      await repositorio.delete(pagos.map((pago) => pago.id));
    }
    return true;
  }

  async rechazar(manager: EntityManager, pago: Pago): Promise<void> {
    await manager
      .getRepository(Pago)
      .update(pago.id, { estado: EstadoPago.Rechazado });
  }
}
