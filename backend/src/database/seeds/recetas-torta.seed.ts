import { DataSource } from 'typeorm';
import { Insumo } from '../../modules/inventario-catalogo/insumos/entities/insumo.entity';
import { UnidadMedida } from '../../modules/inventario-catalogo/insumos/entities/unidad-medida.entity';
import { DetalleReceta } from '../../modules/inventario-catalogo/recetas/entities/detalle-receta.entity';
import { EscalaReceta } from '../../modules/inventario-catalogo/recetas/entities/escala-receta.entity';
import { Receta } from '../../modules/inventario-catalogo/recetas/entities/receta.entity';
import { OpcionTorta } from '../../modules/reportes-automatizaciones/configuracion/entities/opcion-torta.entity';
import { claveDeOpcion } from '../../modules/reportes-automatizaciones/configuracion/opciones-torta.service';
import { Seed } from './seed.interface';

type Linea = [insumo: string, cantidad: number, sigla: string];

/** El bizcochuelo base de 1 kg de torta; cada sabor le suma lo suyo. */
const BIZCOCHUELO: Linea[] = [
  ['Huevos', 4, 'u'],
  ['Azúcar', 120, 'g'],
  ['Harina 0000', 120, 'g'],
  ['Polvo de hornear', 5, 'g'],
];

/** Lo que se agrega a la base para cada sabor. */
const SABORES: Record<string, Linea[]> = {
  Marmolado: [
    ['Cacao amargo', 15, 'g'],
    ['Esencia de vainilla', 5, 'ml'],
  ],
  Chocolate: [
    ['Cacao amargo', 30, 'g'],
    ['Manteca', 30, 'g'],
  ],
  Café: [['Café instantáneo', 10, 'g']],
  Vainilla: [['Esencia de vainilla', 10, 'ml']],
  Limón: [['Limones', 100, 'g']],
  // Lo agregó el negocio en Parámetros: el pudín lleva más manteca.
  Pudín: [
    ['Manteca', 120, 'g'],
    ['Esencia de vainilla', 5, 'ml'],
  ],
};

/** Lo que lleva el relleno de 1 kg de torta. */
const RELLENOS: Record<string, Linea[]> = {
  'Dulce de leche': [['Dulce de leche repostero', 300, 'g']],
  'Hojaldre y dulce de leche': [
    ['Dulce de leche repostero', 250, 'g'],
    ['Masa de hojaldre', 100, 'g'],
  ],
  'Crema de frutos rojos': [
    ['Crema de leche', 200, 'ml'],
    ['Azúcar', 30, 'g'],
    ['Frutos rojos congelados', 120, 'g'],
  ],
  'Crema con frutilla': [
    ['Crema de leche', 200, 'ml'],
    ['Azúcar', 30, 'g'],
    ['Frutillas', 150, 'g'],
  ],
  Nutella: [['Pasta de avellanas y cacao', 250, 'g']],
  'Crema Oreo': [
    ['Crema de leche', 200, 'ml'],
    ['Azúcar', 30, 'g'],
    ['Galletitas de chocolate rellenas', 100, 'g'],
  ],
};

/** Las recetas de ejemplo, por nombre de la opción (sin importar mayúsculas, tildes ni espacios). */
const RECETAS = new Map<string, Linea[]>([
  ...Object.entries(SABORES).map(([nombre, extra]): [string, Linea[]] => [
    claveDeOpcion(nombre),
    [...BIZCOCHUELO, ...extra],
  ]),
  ...Object.entries(RELLENOS).map(([nombre, lineas]): [string, Linea[]] => [
    claveDeOpcion(nombre),
    lineas,
  ]),
]);

/**
 * Datos de EJEMPLO: la receta por kilo de cada sabor y relleno de torta (cantidades inventadas,
 * no las recetas reales del negocio). Solo carga las opciones que todavía no tienen receta; las
 * que no tienen receta de ejemplo (por ejemplo, las que agregó el negocio) se informan y quedan
 * para cargar a mano en Parámetros.
 */
export const recetasTortaSeed: Seed = {
  nombre: 'recetas por kilo de sabores y rellenos de ejemplo',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const insumos = new Map(
      (await dataSource.getRepository(Insumo).find()).map((i) => [i.nombre, i]),
    );
    const unidades = new Map(
      (await dataSource.getRepository(UnidadMedida).find()).map((u) => [
        u.sigla,
        u,
      ]),
    );
    const opciones = await dataSource.getRepository(OpcionTorta).find();
    await dataSource.transaction(async (manager) => {
      for (const opcion of opciones) {
        const tiene = await manager
          .getRepository(Receta)
          .existsBy({ opcionTorta: { id: opcion.id } });
        if (tiene) continue;
        const lineas = RECETAS.get(claveDeOpcion(opcion.nombre));
        if (!lineas) {
          console.log(
            `  ${opcion.tipo} "${opcion.nombre}": sin receta de ejemplo, queda para cargar en Parámetros.`,
          );
          continue;
        }
        const faltan = lineas.filter(([insumo]) => !insumos.has(insumo));
        if (faltan.length > 0) {
          console.log(
            `  ${opcion.tipo} "${opcion.nombre}": faltan los insumos ${faltan.map(([i]) => i).join(', ')}.`,
          );
          continue;
        }
        const receta = await manager.getRepository(Receta).save({
          nombre: `${opcion.nombre} (por kilo)`,
          descripcionElaboracion: null,
          producto: null,
          opcionTorta: opcion,
        });
        const escala = await manager.getRepository(EscalaReceta).save({
          receta,
          unidadesRinde: 1,
          tiempoElaboracionHoras: 0,
          esReferencia: true,
        });
        for (const [insumo, cantidad, sigla] of lineas) {
          await manager.getRepository(DetalleReceta).save({
            escala,
            insumo: insumos.get(insumo)!,
            unidadMedida: unidades.get(sigla)!,
            cantidadRequerida: cantidad,
          });
        }
        console.log(`  ${opcion.tipo} "${opcion.nombre}": receta cargada.`);
      }
    });
  },
};
