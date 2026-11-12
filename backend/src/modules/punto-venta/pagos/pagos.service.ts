import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, LessThan, Repository } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import type { Venta } from '../ventas/entities/venta.entity';
import { MedioPago, NombreMedioPago } from './entities/medio-pago.entity';
import { EstadoPago, Pago, TipoPago } from './entities/pago.entity';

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

  async rechazar(manager: EntityManager, pago: Pago): Promise<void> {
    await manager
      .getRepository(Pago)
      .update(pago.id, { estado: EstadoPago.Rechazado });
  }
}
