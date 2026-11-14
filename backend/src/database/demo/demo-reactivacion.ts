import { fechaLocalISO, sumarDias } from '../../common/utils/fechas';
import {
  Cliente,
  EstadoCliente,
} from '../../modules/clientes/entities/cliente.entity';
import { CampanaReactivacion } from '../../modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/campana-reactivacion.entity';
import { ClienteCampana } from '../../modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/cliente-campana.entity';
import { EjecucionCampana } from '../../modules/reportes-automatizaciones/automatizaciones/campana-reactivacion/entities/ejecucion-campana.entity';
import dataSource from '../data-source';

/** Cuántos días atrás se llevan las fechas: más que el umbral por defecto (60). */
const DIAS_ATRAS = 70;

/**
 * Prepara una demostración de la campaña de reactivación (MI-03) sin esperar semanas.
 * SOLO para la base de desarrollo: se niega a correr en producción.
 *
 *   npm run demo:reactivacion                 borra los registros anteriores de la campaña y lleva
 *                                             70 días atrás la última compra (o el registro, si
 *                                             nunca compró) de los clientes activos con correo.
 *   npm run demo:reactivacion -- --reiniciar  solo borra los registros de la campaña y la deja
 *                                             desactivada.
 */
async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'Este script es solo para la base de desarrollo. No se hizo nada.',
    );
    process.exit(1);
  }
  const reiniciar = process.argv.includes('--reiniciar');
  await dataSource.initialize();
  try {
    await dataSource.transaction(async (manager) => {
      const contactos = await manager.getRepository(ClienteCampana).count();
      const ejecuciones = await manager.getRepository(EjecucionCampana).count();
      await manager
        .createQueryBuilder()
        .delete()
        .from(ClienteCampana)
        .execute();
      await manager
        .createQueryBuilder()
        .delete()
        .from(EjecucionCampana)
        .execute();
      console.log(
        `Registros de la campaña borrados: ${ejecuciones} ejecuciones y ${contactos} contactos.`,
      );

      if (reiniciar) {
        await manager
          .createQueryBuilder()
          .update(CampanaReactivacion)
          .set({ activa: false })
          .execute();
        console.log('La campaña quedó desactivada.');
        return;
      }

      const fecha = sumarDias(fechaLocalISO(), -DIAS_ATRAS);
      const clientes = await manager
        .getRepository(Cliente)
        .createQueryBuilder('cliente')
        .innerJoinAndSelect('cliente.persona', 'persona')
        .where('cliente.estado = :activo', { activo: EstadoCliente.Activo })
        .andWhere('persona.email IS NOT NULL')
        .getMany();
      for (const cliente of clientes) {
        const nombre = `${cliente.persona.nombre} ${cliente.persona.apellido}`;
        if (cliente.fechaUltimaCompra) {
          await manager
            .getRepository(Cliente)
            .update(cliente.id, { fechaUltimaCompra: fecha });
          console.log(
            `${nombre}: última compra llevada al ${fecha} (recibirá "te extrañamos").`,
          );
        } else {
          await manager
            .getRepository(Cliente)
            .update(cliente.id, { fechaRegistro: fecha });
          console.log(
            `${nombre}: registro llevado al ${fecha} (recibirá "tu primera compra").`,
          );
        }
      }
      console.log(
        '\nListo. En el panel: Campaña de reactivación → activala, guardá y apretá "Ejecutar ahora".',
      );
    });
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error('No se pudo preparar la demostración:', error);
  process.exit(1);
});
