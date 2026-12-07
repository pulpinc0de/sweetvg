import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, In, Repository } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { fechaLocalISO } from '../../../common/utils/fechas';
import type { Pedido } from '../../pedidos-produccion/pedidos/entities/pedido.entity';
import type { Usuario } from '../../seguridad-acceso/empleados/entities/usuario.entity';
import { menorCantidad, restarCantidades, sumarCantidades } from './cantidades';
import { EstadoLote, LoteInsumo } from './entities/lote-insumo.entity';
import { TipoMovimientoInsumo } from './entities/movimiento-insumo.entity';
import { EstadoReserva, ReservaInsumo } from './entities/reserva-insumo.entity';
import { InsumosService } from './insumos.service';
import { LotesService } from './lotes.service';

/** Cuánto hace falta de un insumo, en su propia unidad. */
export interface Necesidad {
  insumoId: string;
  cantidad: number;
}

/** Lo que no se pudo reservar de un insumo. */
export interface Faltante {
  insumoId: string;
  nombre: string;
  unidad: string;
  cantidad: number;
}

/** Un lote con lo que le queda libre (su saldo menos lo que está reservado para pedidos). */
export interface LoteLibre {
  lote: LoteInsumo;
  libre: number;
}

/** Una reserva activa o consumida de un pedido, para mostrar. */
export interface ReservaDelPedido {
  insumoId: string;
  insumo: string;
  unidad: string;
  cantidad: number;
  estado: EstadoReserva;
  /** `AAAA-MM-DD`, o null si el lote no vence. */
  venceElLote: string | null;
}

const sinCero = (cantidad: number) => Math.round(cantidad * 1000) > 0;

/**
 * Las reservas de insumos de los pedidos personalizados: aparta cantidades de los lotes al tomar
 * un pedido, las libera si se cancela, las descuenta cuando entra en producción y las pasa a otro
 * lote si el suyo vence o se da de baja. Lo libre de un lote se calcula: saldo menos reservas activas.
 */
@Injectable()
export class ReservasInsumoService {
  constructor(
    @InjectRepository(ReservaInsumo)
    private readonly reservas: Repository<ReservaInsumo>,
    private readonly lotes: LotesService,
    private readonly insumos: InsumosService,
  ) {}

  /**
   * Lo que tiene reservado cada lote dado (reservas activas). Con `manager`, dentro de la
   * transacción en curso.
   */
  async reservadoPorLote(
    loteIds: string[],
    manager: EntityManager = this.reservas.manager,
  ): Promise<Map<string, number>> {
    if (loteIds.length === 0) return new Map();
    const filas = await manager
      .getRepository(ReservaInsumo)
      .createQueryBuilder('reserva')
      .select('reserva.loteId', 'loteId')
      .addSelect('SUM(reserva.cantidad)', 'total')
      .where('reserva.loteId IN (:...loteIds)', { loteIds })
      .andWhere('reserva.estado = :activa', { activa: EstadoReserva.Activa })
      .groupBy('reserva.loteId')
      .getRawMany<{ loteId: string; total: string }>();
    return new Map(filas.map((f) => [f.loteId, Number(f.total)]));
  }

  /** Lo que tiene reservado cada insumo en lotes que todavía se pueden usar. */
  async reservadoPorInsumo(
    insumoIds: string[],
    hoy = fechaLocalISO(),
  ): Promise<Map<string, number>> {
    if (insumoIds.length === 0) return new Map();
    const filas = await this.reservas
      .createQueryBuilder('reserva')
      .innerJoin('reserva.lote', 'lote')
      .select('lote.insumoId', 'insumoId')
      .addSelect('SUM(reserva.cantidad)', 'total')
      .where('lote.insumoId IN (:...insumoIds)', { insumoIds })
      .andWhere('reserva.estado = :activa', { activa: EstadoReserva.Activa })
      .andWhere('lote.estado = :vigente', { vigente: EstadoLote.Vigente })
      .andWhere(
        '(lote.fechaVencimiento IS NULL OR lote.fechaVencimiento >= :hoy)',
        { hoy },
      )
      .groupBy('lote.insumoId')
      .getRawMany<{ insumoId: string; total: string }>();
    return new Map(filas.map((f) => [f.insumoId, Number(f.total)]));
  }

  /**
   * Los lotes vigentes del insumo con lo que les queda libre, en orden FEFO y bloqueados hasta el
   * final de la transacción. Es de donde puede salir un consumo que no sea de un pedido.
   */
  async libresParaConsumir(
    manager: EntityManager,
    insumoId: string,
    hoy: string,
  ): Promise<LoteLibre[]> {
    const lotes = await this.lotes.vigentesParaConsumir(manager, insumoId, hoy);
    const reservado = await this.reservadoPorLote(
      lotes.map((l) => l.id),
      manager,
    );
    return lotes.map((lote) => ({
      lote,
      libre: Math.max(
        0,
        restarCantidades(lote.cantidadRestante, reservado.get(lote.id) ?? 0),
      ),
    }));
  }

  /**
   * Reserva lo que necesita el pedido. Prefiere los lotes que vencen después del retiro (del que
   * vence antes al último); si no alcanzan, usa los que vencen antes. Si `parcial` es falso y algo
   * no alcanza, no reserva nada y explica qué falta; si es verdadero, reserva lo que puede y
   * devuelve lo que faltó.
   */
  async reservar(
    manager: EntityManager,
    pedidoId: string,
    necesidades: Necesidad[],
    fechaRetiro: string,
    parcial: boolean,
  ): Promise<Faltante[]> {
    const hoy = fechaLocalISO();
    const ahora = new Date();
    const aGuardar: Partial<ReservaInsumo>[] = [];
    const faltantes: Faltante[] = [];
    const conCantidad = necesidades.filter((n) => sinCero(n.cantidad));
    const insumos = new Map(
      (await this.insumos.listarPorIds(conCantidad.map((n) => n.insumoId))).map(
        (i) => [i.id, i],
      ),
    );
    for (const necesidad of conCantidad) {
      const lotes = await this.libresParaConsumir(
        manager,
        necesidad.insumoId,
        hoy,
      );
      const sirve = (l: LoteLibre) =>
        l.lote.fechaVencimiento === null ||
        l.lote.fechaVencimiento >= fechaRetiro;
      const orden = [...lotes.filter(sirve), ...lotes.filter((l) => !sirve(l))];
      let pendiente = necesidad.cantidad;
      for (const { lote, libre } of orden) {
        if (!sinCero(pendiente)) break;
        if (!sinCero(libre)) continue;
        const tomado = menorCantidad(libre, pendiente);
        aGuardar.push({
          cantidad: tomado,
          fechaHora: ahora,
          estado: EstadoReserva.Activa,
          pedido: { id: pedidoId } as Pedido,
          lote,
        });
        pendiente = restarCantidades(pendiente, tomado);
      }
      if (sinCero(pendiente)) {
        const insumo = insumos.get(necesidad.insumoId);
        faltantes.push({
          insumoId: necesidad.insumoId,
          nombre: insumo?.nombre ?? 'Insumo',
          unidad: insumo?.unidadMedida.sigla ?? '',
          cantidad: pendiente,
        });
      }
    }
    if (faltantes.length > 0 && !parcial) {
      throw new ErrorDeNegocio(
        `No hay insumos suficientes para tomar este pedido. Faltan: ${faltantes
          .map((f) => `${f.cantidad} ${f.unidad} de ${f.nombre}`)
          .join('; ')}.`,
        409,
      );
    }
    if (aGuardar.length > 0) {
      await manager.getRepository(ReservaInsumo).save(aGuardar);
    }
    return faltantes;
  }

  /** El pedido se canceló: lo que tenía reservado vuelve a estar libre. */
  async liberar(manager: EntityManager, pedidoId: string): Promise<void> {
    await manager
      .getRepository(ReservaInsumo)
      .update(
        { pedido: { id: pedidoId }, estado: EstadoReserva.Activa },
        { estado: EstadoReserva.Liberada },
      );
  }

  /** Borra las reservas de un pedido que se descarta sin haberse tomado (nunca se pagó). */
  async eliminarDelPedido(
    manager: EntityManager,
    pedidoId: string,
  ): Promise<void> {
    await manager
      .getRepository(ReservaInsumo)
      .createQueryBuilder()
      .delete()
      .where('"pedidoId" = :pedidoId', { pedidoId })
      .execute();
  }

  /**
   * El pedido entró en producción: descuenta de cada lote lo reservado, con un movimiento de
   * consumo por reserva. Si un lote ya no tiene el saldo (no debería pasar), descuenta lo que hay.
   */
  async consumir(
    manager: EntityManager,
    pedidoId: string,
    usuarioId: string,
    motivo: string,
  ): Promise<void> {
    const activas = await manager.getRepository(ReservaInsumo).find({
      where: { pedido: { id: pedidoId }, estado: EstadoReserva.Activa },
      relations: { lote: true },
    });
    const ahora = new Date();
    for (const reserva of activas) {
      const lote = await this.lotes.bloquearLote(manager, reserva.lote.id);
      if (lote) {
        const cantidad = menorCantidad(reserva.cantidad, lote.cantidadRestante);
        if (sinCero(cantidad)) {
          const restante = restarCantidades(lote.cantidadRestante, cantidad);
          await this.lotes.registrarMovimiento(manager, {
            lote,
            tipoMovimiento: TipoMovimientoInsumo.EgresoConsumo,
            cantidad,
            fechaHora: ahora,
            motivo,
            usuario: { id: usuarioId } as Usuario,
          });
          await this.lotes.actualizarLote(manager, lote.id, {
            cantidadRestante: restante,
            estado:
              restante === 0 && lote.estado === EstadoLote.Vigente
                ? EstadoLote.Agotado
                : lote.estado,
          });
        }
      }
      await manager
        .getRepository(ReservaInsumo)
        .update(reserva.id, { estado: EstadoReserva.Consumida });
    }
  }

  /**
   * Los lotes dados ya no se pueden usar (vencieron o se dieron de baja): sus reservas activas pasan
   * a otros lotes del mismo insumo, para el mismo pedido. Lo que no se pueda volver a reservar
   * queda faltando; el pedido lo muestra y se completa cuando entra un lote nuevo.
   */
  async reubicarDeLotes(
    manager: EntityManager,
    loteIds: string[],
  ): Promise<void> {
    if (loteIds.length === 0) return;
    const activas = await manager.getRepository(ReservaInsumo).find({
      where: { lote: { id: In(loteIds) }, estado: EstadoReserva.Activa },
      relations: { lote: { insumo: true }, pedido: true },
    });
    for (const reserva of activas) {
      await manager
        .getRepository(ReservaInsumo)
        .update(reserva.id, { estado: EstadoReserva.Liberada });
      await this.reservar(
        manager,
        reserva.pedido.id,
        [{ insumoId: reserva.lote.insumo.id, cantidad: reserva.cantidad }],
        fechaLocalISO(reserva.pedido.fechaEntregaComprometida),
        true,
      );
    }
  }

  /** Lo que tiene reservado (activo) cada pedido dado, por insumo. */
  async reservadoPorPedido(
    pedidoIds: string[],
  ): Promise<Map<string, Map<string, number>>> {
    const resultado = new Map<string, Map<string, number>>();
    if (pedidoIds.length === 0) return resultado;
    const filas = await this.reservas
      .createQueryBuilder('reserva')
      .innerJoin('reserva.lote', 'lote')
      .select('reserva.pedidoId', 'pedidoId')
      .addSelect('lote.insumoId', 'insumoId')
      .addSelect('SUM(reserva.cantidad)', 'total')
      .where('reserva.pedidoId IN (:...pedidoIds)', { pedidoIds })
      .andWhere('reserva.estado = :activa', { activa: EstadoReserva.Activa })
      .groupBy('reserva.pedidoId')
      .addGroupBy('lote.insumoId')
      .getRawMany<{ pedidoId: string; insumoId: string; total: string }>();
    for (const fila of filas) {
      const delPedido = resultado.get(fila.pedidoId) ?? new Map();
      delPedido.set(fila.insumoId, Number(fila.total));
      resultado.set(fila.pedidoId, delPedido);
    }
    return resultado;
  }

  /**
   * Lo que consumió cada pedido dado, por insumo, valuado al precio de compra del lote del que
   * salió.
   */
  async consumidoPorPedidos(
    pedidoIds: string[],
  ): Promise<Map<string, { insumoId: string; costo: number }[]>> {
    const resultado = new Map<string, { insumoId: string; costo: number }[]>();
    if (pedidoIds.length === 0) return resultado;
    const filas = await this.reservas
      .createQueryBuilder('reserva')
      .innerJoin('reserva.lote', 'lote')
      .select('reserva.pedidoId', 'pedidoId')
      .addSelect('lote.insumoId', 'insumoId')
      .addSelect('SUM(reserva.cantidad * lote.precioUnitarioCompra)', 'costo')
      .where('reserva.pedidoId IN (:...pedidoIds)', { pedidoIds })
      .andWhere('reserva.estado = :consumida', {
        consumida: EstadoReserva.Consumida,
      })
      .groupBy('reserva.pedidoId')
      .addGroupBy('lote.insumoId')
      .getRawMany<{ pedidoId: string; insumoId: string; costo: string }>();
    for (const { pedidoId, insumoId, costo } of filas) {
      const delPedido = resultado.get(pedidoId) ?? [];
      delPedido.push({ insumoId, costo: Number(costo) });
      resultado.set(pedidoId, delPedido);
    }
    return resultado;
  }

  /** Las reservas activas o consumidas de un pedido, con su insumo y el vencimiento del lote. */
  async delPedido(pedidoId: string): Promise<ReservaDelPedido[]> {
    const filas = await this.reservas.find({
      where: {
        pedido: { id: pedidoId },
        estado: In([EstadoReserva.Activa, EstadoReserva.Consumida]),
      },
      relations: { lote: { insumo: { unidadMedida: true } } },
    });
    return filas.map((r) => ({
      insumoId: r.lote.insumo.id,
      insumo: r.lote.insumo.nombre,
      unidad: r.lote.insumo.unidadMedida.sigla,
      cantidad: r.cantidad,
      estado: r.estado,
      venceElLote: r.lote.fechaVencimiento,
    }));
  }

  /** Si el pedido tiene alguna reserva (los pedidos anteriores a las reservas no tienen). */
  tieneReservas(pedidoId: string): Promise<boolean> {
    return this.reservas.existsBy({ pedido: { id: pedidoId } });
  }

  /** Suma lo libre de una lista de lotes. */
  static totalLibre(lotes: LoteLibre[]): number {
    return sumarCantidades(lotes.map((l) => l.libre));
  }
}
