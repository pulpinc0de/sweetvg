import { DataSource } from 'typeorm';
import {
  CampanaReactivacion,
  PLANTILLA_INACTIVOS,
  PLANTILLA_SIN_COMPRAS,
} from '../../modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/campana-reactivacion.entity';
import {
  REGLAS_POR_DEFECTO,
  ReglaCupon,
} from '../../modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/regla-cupon.entity';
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
  nombre: 'configuración, horario de atención y campaña de reactivación',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const configuracion = dataSource.getRepository(ConfiguracionSistema);
    if ((await configuracion.count()) === 0) {
      // Los valores por defecto están definidos en la entidad.
      await configuracion.insert({});
    }

    // La campaña de reactivación (MI-03) nace desactivada y con los mensajes de ejemplo.
    const campana = dataSource.getRepository(CampanaReactivacion);
    if ((await campana.count()) === 0) {
      await campana.insert({
        plantillaCorreo: PLANTILLA_INACTIVOS,
        plantillaCorreoSinCompras: PLANTILLA_SIN_COMPRAS,
      });
    }
    // El descuento del cupón de cada grupo de clientes, con los porcentajes por defecto.
    const reglas = dataSource.getRepository(ReglaCupon);
    if ((await reglas.count()) === 0) {
      const { id } = await campana.findOneOrFail({ where: {} });
      await reglas.insert(
        REGLAS_POR_DEFECTO.map((regla) => ({ ...regla, campana: { id } })),
      );
    }

    const horarios = dataSource.getRepository(HorarioAtencion);
    if ((await horarios.count()) === 0) {
      await horarios.insert(HORARIO_POR_DEFECTO);
    }
  },
};
