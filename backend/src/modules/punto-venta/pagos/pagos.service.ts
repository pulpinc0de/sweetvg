import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, LessThan, Repository } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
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

  /** Anota la orden de la billetera virtual con la que se está cobrando este pago. */
  async registrarOrdenExterna(
    pagoId: string,
    idOperacionExterno: string,
  ): Promise<void> {
    await this.pagos.update(pagoId, { idOperacionExterno });
  }

  /** El pago con su venta, bloqueado hasta que termine la transacción (evita confirmarlo dos veces). */
  buscarBloqueado(manager: EntityManager, id: string): Promise<Pago | null> {
    return manager
      .getRepository(Pago)
      .createQueryBuilder('pago')
      .innerJoinAndSelect('pago.venta', 'venta')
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
