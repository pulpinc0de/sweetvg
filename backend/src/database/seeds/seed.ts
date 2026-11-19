import dataSource from '../data-source';
import { administradorSeed } from './administrador.seed';
import { catalogoSeed } from './catalogo.seed';
import { configuracionSeed } from './configuracion.seed';
import { cargarCostosIniciales } from './costos-iniciales';
import { estadosPedidoSeed } from './estados-pedido.seed';
import { inventarioSeed } from './inventario.seed';
import { recetasSeed } from './recetas.seed';
import { recetasTortaSeed } from './recetas-torta.seed';
import { mediosPagoSeed } from './medios-pago.seed';
import { rolesSeed } from './roles.seed';
import { Seed } from './seed.interface';
import { unidadesMedidaSeed } from './unidades-medida.seed';

/** Seeds en orden de ejecución. Se agregan acá a medida que cada módulo los necesita. */
const seeds: Seed[] = [
  rolesSeed,
  administradorSeed,
  configuracionSeed,
  mediosPagoSeed,
  estadosPedidoSeed,
  unidadesMedidaSeed,
  catalogoSeed,
  inventarioSeed,
  recetasSeed,
  recetasTortaSeed,
];

async function ejecutarSeeds(): Promise<void> {
  await dataSource.initialize();
  try {
    if (seeds.length === 0) {
      console.log('No hay seeds registrados todavía.');
      return;
    }
    for (const seed of seeds) {
      console.log(`Ejecutando seed: ${seed.nombre}`);
      await seed.ejecutar(dataSource);
    }
  } finally {
    await dataSource.destroy();
  }
  // Va al final: necesita los productos, las recetas y los lotes que cargaron los seeds anteriores.
  await cargarCostosIniciales();
  console.log('Seeds finalizados.');
}

ejecutarSeeds().catch((error: unknown) => {
  console.error('Falló la carga de datos iniciales:', error);
  process.exit(1);
});
