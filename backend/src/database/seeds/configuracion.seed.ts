import { DataSource } from 'typeorm';
import { ConfiguracionSistema } from '../../modules/reportes-automatizaciones/configuracion/entities/configuracion-sistema.entity';
import { HorarioAtencion } from '../../modules/reportes-automatizaciones/configuracion/entities/horario-atencion.entity';
import { Seed } from './seed.interface';

/** Lunes a viernes de 08:00 a 12:00 y de 16:00 a 20:00; sábados de 08:00 a 12:00. */
const HORARIO_POR_DEFECTO = [
  ...[1, 2, 3, 4, 5].flatMap((diaSemana) => [
    { diaSemana, horaDesde: '08:00', horaHasta: '12:00' },
    { diaSemana, horaDesde: '16:00', horaHasta: '20:00' },
  ]),
  { diaSemana: 6, horaDesde: '08:00', horaHasta: '12:00' },
];

/**
 * Datos iniciales del sistema (no de ejemplo): la configuración con los valores por defecto del
 * proyecto y el horario de atención actual. No pisa lo que el Administrador ya haya cambiado.
 */
export const configuracionSeed: Seed = {
  nombre: 'configuración y horario de atención',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const configuracion = dataSource.getRepository(ConfiguracionSistema);
    if ((await configuracion.count()) === 0) {
      // Los valores por defecto están definidos en la entidad.
      await configuracion.insert({});
    }

    const horarios = dataSource.getRepository(HorarioAtencion);
    if ((await horarios.count()) === 0) {
      await horarios.insert(HORARIO_POR_DEFECTO);
    }
  },
};
