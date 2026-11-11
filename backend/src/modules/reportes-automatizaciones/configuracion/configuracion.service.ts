import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, Repository } from 'typeorm';
import {
  ConfiguracionSistema,
  ID_CONFIGURACION,
} from './entities/configuracion-sistema.entity';
import { HorarioAtencion } from './entities/horario-atencion.entity';
import { PeriodoNoLaborable } from './entities/periodo-no-laborable.entity';

/** Lectura de los parámetros del sistema. La edición llega con el panel del Administrador. */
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

  /** Cambia el valor de la hora de trabajo con el que se estiman las tortas. */
  async actualizarCostoManoObraHora(
    valor: number,
  ): Promise<ConfiguracionSistema> {
    await this.configuracion.update(ID_CONFIGURACION, {
      costoManoObraHora: valor,
    });
    return this.obtener();
  }

  /** Los tramos de atención, por día de la semana y hora. */
  horariosDeAtencion(): Promise<HorarioAtencion[]> {
    return this.horarios.find({
      order: { diaSemana: 'ASC', horaDesde: 'ASC' },
    });
  }

  /** Los períodos no laborables que todavía no terminaron a la fecha dada (`AAAA-MM-DD`). */
  periodosNoLaborablesDesde(fecha: string): Promise<PeriodoNoLaborable[]> {
    return this.periodos.find({
      where: { fechaHasta: MoreThanOrEqual(fecha) },
      order: { fechaDesde: 'ASC' },
    });
  }
}
