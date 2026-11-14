import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import { ActualizarParametrosDto } from './dto/actualizar-parametros.dto';
import {
  ConfiguracionSistema,
  ID_CONFIGURACION,
} from './entities/configuracion-sistema.entity';
import { HorarioAtencion } from './entities/horario-atencion.entity';
import { PeriodoNoLaborable } from './entities/periodo-no-laborable.entity';

/** Lectura y edición de los parámetros del sistema, y lectura del horario y los períodos no laborables. */
@Injectable()
export class ConfiguracionService {
  constructor(
    @InjectRepository(ConfiguracionSistema)
    private readonly configuracion: Repository<ConfiguracionSistema>,
    @InjectRepository(HorarioAtencion)
    private readonly horarios: Repository<HorarioAtencion>,
    @InjectRepository(PeriodoNoLaborable)
    private readonly periodos: Repository<PeriodoNoLaborable>,
  ) {}

  obtener(): Promise<ConfiguracionSistema> {
    return this.configuracion.findOneByOrFail({ id: ID_CONFIGURACION });
  }

  /**
   * Cambia los parámetros indicados y deja los demás como estaban. Los valores ya fueron
   * validados contra el rango de cada parámetro; acá solo se exige que haya algo para cambiar.
   */
  async actualizar(
    datos: ActualizarParametrosDto,
  ): Promise<ConfiguracionSistema> {
    const cambios = Object.fromEntries(
      Object.entries(datos).filter(([, valor]) => valor !== undefined),
    );
    if (Object.keys(cambios).length === 0) {
      throw new ErrorDeNegocio(
        'Indicá al menos un parámetro para cambiar.',
        400,
        'DATOS_INVALIDOS',
      );
    }
    await this.configuracion.update(ID_CONFIGURACION, cambios);
    return this.obtener();
  }

  /** Prende o apaga la cotización automática a proveedores (MI-02). */
  async cambiarCotizacionAutomatica(activa: boolean): Promise<boolean> {
    await this.configuracion.update(ID_CONFIGURACION, {
      cotizacionAutomaticaActiva: activa,
    });
    return (await this.obtener()).cotizacionAutomaticaActiva;
  }

  /** Los tramos de atención, por día de la semana y hora. */
  horariosDeAtencion(): Promise<HorarioAtencion[]> {
    return this.horarios.find({
      order: { diaSemana: 'ASC', horaDesde: 'ASC' },
    });
  }

  /** Todos los períodos no laborables, del más reciente al más antiguo. */
  listarPeriodosNoLaborables(): Promise<PeriodoNoLaborable[]> {
    return this.periodos.find({ order: { fechaDesde: 'DESC' } });
  }

  buscarPeriodoNoLaborable(id: string): Promise<PeriodoNoLaborable | null> {
    return this.periodos.findOneBy({ id });
  }

  /**
   * Guarda el período si no se superpone con otro. La tabla se bloquea durante la operación para
   * que dos altas simultáneas no se superpongan entre sí. Si se superpone, devuelve el existente
   * y no guarda nada.
   */
  async registrarPeriodoNoLaborable(
    datos: Pick<PeriodoNoLaborable, 'fechaDesde' | 'fechaHasta' | 'motivo'>,
  ): Promise<
    | { periodo: PeriodoNoLaborable; superpuesto?: undefined }
    | { periodo?: undefined; superpuesto: PeriodoNoLaborable }
  > {
    return this.periodos.manager.transaction(async (manager) => {
      await manager.query(
        'LOCK TABLE "periodo_no_laborable" IN SHARE ROW EXCLUSIVE MODE',
      );
      const repositorio = manager.getRepository(PeriodoNoLaborable);
      const superpuesto = await repositorio.findOne({
        where: {
          fechaDesde: LessThanOrEqual(datos.fechaHasta),
          fechaHasta: MoreThanOrEqual(datos.fechaDesde),
        },
        order: { fechaDesde: 'ASC' },
      });
      if (superpuesto) return { superpuesto };
      return { periodo: await repositorio.save(repositorio.create(datos)) };
    });
  }

  async eliminarPeriodoNoLaborable(id: string): Promise<void> {
    await this.periodos.delete({ id });
  }

  /** Los períodos no laborables que todavía no terminaron a la fecha dada (`AAAA-MM-DD`). */
  periodosNoLaborablesDesde(fecha: string): Promise<PeriodoNoLaborable[]> {
    return this.periodos.find({
      where: { fechaHasta: MoreThanOrEqual(fecha) },
      order: { fechaDesde: 'ASC' },
    });
  }
}
