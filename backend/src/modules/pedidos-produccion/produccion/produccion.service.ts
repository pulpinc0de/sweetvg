import { Injectable } from '@nestjs/common';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { DataSource, type EntityManager } from 'typeorm';
import { fechaLocalISO } from '../../../common/utils/fechas';
import { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { Pedido } from '../pedidos/entities/pedido.entity';
import {
  EstadoOrdenDeProduccion,
  OrdenDeProduccion,
} from './entities/orden-de-produccion.entity';
import {
  calcularDiasDeProduccion,
  calcularInicioSugerido,
  type CalendarioLaborable,
} from './produccion.calculos';

/** Las órdenes de producción: nacen cuando se acredita la seña de un pedido. */
@Injectable()
export class ProduccionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configuracion: ConfiguracionService,
  ) {}

  /**
   * Crea la orden de un pedido recién señado. El tiempo sale de las horas de trabajo de la
   * estimación de la torta; el pedido tiene que venir con su `estimacion` cargada (nula si es
   * una mesa dulce sola). Mientras las recetas no aporten su tiempo de elaboración, la mesa dulce
   * no suma días: el Administrador puede corregir el tiempo con el ajuste manual.
   */
  async crearOrden(
    manager: EntityManager,
    pedido: Pedido,
    ahora: Date,
  ): Promise<OrdenDeProduccion> {
    const config = await this.configuracion.obtener();
    const tiempoEstimadoDias = calcularDiasDeProduccion(
      pedido.estimacion?.horasManoObra ?? 0,
      config.horasTrabajoPorDia,
    );
    const fechaInicioSugerida = calcularInicioSugerido(
      fechaLocalISO(pedido.fechaEntregaComprometida),
      tiempoEstimadoDias,
      await this.calendario(ahora),
    );

    const repositorio = manager.getRepository(OrdenDeProduccion);
    return repositorio.save(
      repositorio.create({
        fechaCreacion: ahora,
        fechaInicioSugerida,
        tiempoEstimadoDias,
        ajusteManual: 0,
        pedido: { id: pedido.id } as Pedido,
      }),
    );
  }

  /**
   * Quita la orden de un pedido que se canceló antes de empezar a prepararse: no tiene sentido
   * que siga en la agenda de producción. No hace nada si el pedido no tiene orden.
   */
  async eliminarOrden(manager: EntityManager, pedidoId: string): Promise<void> {
    await manager
      .getRepository(OrdenDeProduccion)
      .delete({ pedido: { id: pedidoId } });
  }

  /**
   * Cuando cambia la fecha de retiro, vuelve a calcular el día sugerido para empezar, con el
   * tiempo estimado y el ajuste manual que ya tenga la orden. No hace nada si no hay orden.
   */
  async reprogramar(
    manager: EntityManager,
    pedidoId: string,
    fechaRetiro: Date,
    ahora: Date,
  ): Promise<void> {
    const repositorio = manager.getRepository(OrdenDeProduccion);
    const orden = await repositorio.findOne({
      where: { pedido: { id: pedidoId } },
    });
    if (!orden) return;
    const fechaInicioSugerida = calcularInicioSugerido(
      fechaLocalISO(fechaRetiro),
      Math.max(1, orden.tiempoEstimadoDias + orden.ajusteManual),
      await this.calendario(ahora),
    );
    await repositorio.update(orden.id, { fechaInicioSugerida });
  }

  /** La orden acompaña al pedido: empieza a prepararse o queda lista. No hace nada si no hay orden. */
  async cambiarEstadoOrden(
    manager: EntityManager,
    pedidoId: string,
    estado: EstadoOrdenDeProduccion,
  ): Promise<void> {
    await manager
      .getRepository(OrdenDeProduccion)
      .update({ pedido: { id: pedidoId } }, { estado });
  }

  /**
   * El Administrador corrige el tiempo estimado de una orden que todavía no empezó, sumando o
   * restando días; el día sugerido de inicio se vuelve a calcular. Siempre queda al menos un día.
   */
  async ajustar(
    ordenId: string,
    ajusteManual: number,
  ): Promise<OrdenDeProduccion> {
    const ahora = new Date();
    return this.dataSource.transaction(async (manager) => {
      const repositorio = manager.getRepository(OrdenDeProduccion);
      const orden = await repositorio
        .createQueryBuilder('orden')
        .innerJoinAndSelect('orden.pedido', 'pedido')
        .setLock('pessimistic_write', undefined, ['orden'])
        .where('orden.id = :ordenId', { ordenId })
        .getOne();
      if (!orden) {
        throw new ErrorDeNegocio(
          'No encontramos esa orden de producción.',
          404,
          'NO_ENCONTRADO',
        );
      }
      if (orden.estado !== EstadoOrdenDeProduccion.Pendiente) {
        throw new ErrorDeNegocio(
          'La orden ya empezó a prepararse: su tiempo ya no se ajusta.',
          409,
        );
      }
      const dias = orden.tiempoEstimadoDias + ajusteManual;
      if (dias < 1) {
        throw new ErrorDeCampo(
          'ajusteManual',
          `Con ese ajuste la orden quedaría sin días de trabajo. Podés restar hasta ${orden.tiempoEstimadoDias - 1}.`,
        );
      }
      const fechaInicioSugerida = calcularInicioSugerido(
        fechaLocalISO(orden.pedido.fechaEntregaComprometida),
        dias,
        await this.calendario(ahora),
      );
      await repositorio.update(orden.id, { ajusteManual, fechaInicioSugerida });
      orden.ajusteManual = ajusteManual;
      orden.fechaInicioSugerida = fechaInicioSugerida;
      return orden;
    });
  }

  private async calendario(ahora: Date): Promise<CalendarioLaborable> {
    const [tramos, periodos] = await Promise.all([
      this.configuracion.horariosDeAtencion(),
      this.configuracion.periodosNoLaborablesDesde(fechaLocalISO(ahora)),
    ]);
    return {
      diasDeAtencion: new Set(tramos.map((t) => t.diaSemana)),
      periodosNoLaborables: periodos,
    };
  }
}
