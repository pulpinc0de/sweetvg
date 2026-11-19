import { DataSource } from 'typeorm';
import { Insumo } from '../../modules/inventario-catalogo/insumos/entities/insumo.entity';
import {
  EstadoLote,
  LoteInsumo,
} from '../../modules/inventario-catalogo/insumos/entities/lote-insumo.entity';
import {
  MovimientoInsumo,
  TipoMovimientoInsumo,
} from '../../modules/inventario-catalogo/insumos/entities/movimiento-insumo.entity';
import { UnidadMedida } from '../../modules/inventario-catalogo/insumos/entities/unidad-medida.entity';
import {
  HistorialPrecioInsumo,
  OrigenPrecioInsumo,
} from '../../modules/inventario-catalogo/precios/entities/historial-precio-insumo.entity';
import { Producto } from '../../modules/inventario-catalogo/productos/entities/producto.entity';
import { DetalleReceta } from '../../modules/inventario-catalogo/recetas/entities/detalle-receta.entity';
import { EscalaReceta } from '../../modules/inventario-catalogo/recetas/entities/escala-receta.entity';
import { Receta } from '../../modules/inventario-catalogo/recetas/entities/receta.entity';
import { NombreRol } from '../../modules/seguridad-acceso/empleados/entities/rol.entity';
import { Usuario } from '../../modules/seguridad-acceso/empleados/entities/usuario.entity';
import { Seed } from './seed.interface';

/**
 * Datos de EJEMPLO: un lote de cada insumo (para que tengan precio) y recetas inventadas para los
 * productos de ejemplo, así los costos del catálogo dan números. No representan las recetas reales.
 */

/** Precio de compra por unidad del insumo (por kilo, litro o unidad) y cantidad del lote. */
const LOTES: [string, number, number][] = [
  ['Harina 0000', 950, 50],
  ['Azúcar', 1300, 25],
  ['Cacao amargo', 14000, 4],
  ['Chocolate cobertura semiamargo', 18000, 6],
  ['Manteca', 11000, 10],
  ['Leche entera', 1400, 15],
  ['Crema de leche', 6500, 8],
  ['Dulce de leche repostero', 5200, 12],
  ['Huevos', 180, 150],
  ['Esencia de vainilla', 30, 500],
  ['Polvo de hornear', 9000, 1],
  ['Café instantáneo', 26000, 1],
  ['Limones', 1800, 5],
  ['Masa de hojaldre', 6000, 3],
  ['Frutos rojos congelados', 9500, 3],
  ['Frutillas', 7000, 3],
  ['Pasta de avellanas y cacao', 22000, 3],
  ['Galletitas de chocolate rellenas', 9000, 3],
  ['Caja para torta', 900, 40],
  ['Pirotines', 25, 250],
];

type Linea = [insumo: string, cantidad: number, sigla: string];

/** Recetas de una escala para los productos de vidriera: rinde, horas e insumos. */
const RECETAS: Record<
  string,
  { rinde: number; horas: number; insumos: Linea[] }
> = {
  Chocotorta: {
    rinde: 8,
    horas: 1.5,
    insumos: [
      ['Dulce de leche repostero', 800, 'g'],
      ['Crema de leche', 400, 'ml'],
      ['Cacao amargo', 60, 'g'],
    ],
  },
  'Torta Oreo': {
    rinde: 8,
    horas: 2,
    insumos: [
      ['Harina 0000', 300, 'g'],
      ['Crema de leche', 500, 'ml'],
      ['Chocolate cobertura semiamargo', 200, 'g'],
      ['Huevos', 3, 'u'],
    ],
  },
  'Torta Rogel': {
    rinde: 8,
    horas: 3,
    insumos: [
      ['Harina 0000', 500, 'g'],
      ['Manteca', 150, 'g'],
      ['Dulce de leche repostero', 1, 'kg'],
      ['Huevos', 4, 'u'],
      ['Azúcar', 200, 'g'],
    ],
  },
  'Torta de Frutos Rojos': {
    rinde: 8,
    horas: 2.5,
    insumos: [
      ['Harina 0000', 300, 'g'],
      ['Crema de leche', 600, 'ml'],
      ['Azúcar', 250, 'g'],
      ['Huevos', 4, 'u'],
    ],
  },
  'Torta Selva Negra': {
    rinde: 8,
    horas: 3,
    insumos: [
      ['Harina 0000', 250, 'g'],
      ['Cacao amargo', 80, 'g'],
      ['Crema de leche', 700, 'ml'],
      ['Chocolate cobertura semiamargo', 150, 'g'],
      ['Huevos', 5, 'u'],
    ],
  },
  'Tarta de Limón': {
    rinde: 8,
    horas: 2,
    insumos: [
      ['Harina 0000', 250, 'g'],
      ['Manteca', 125, 'g'],
      ['Azúcar', 300, 'g'],
      ['Huevos', 4, 'u'],
    ],
  },
  'Tarta de Frutilla': {
    rinde: 8,
    horas: 2,
    insumos: [
      ['Harina 0000', 250, 'g'],
      ['Manteca', 125, 'g'],
      ['Crema de leche', 300, 'ml'],
      ['Azúcar', 200, 'g'],
    ],
  },
  'Medialunas de manteca': {
    rinde: 24,
    horas: 3,
    insumos: [
      ['Harina 0000', 1, 'kg'],
      ['Manteca', 400, 'g'],
      ['Leche entera', 300, 'ml'],
      ['Azúcar', 150, 'g'],
      ['Huevos', 2, 'u'],
    ],
  },
  'Pastelitos de membrillo': {
    rinde: 24,
    horas: 2.5,
    insumos: [
      ['Harina 0000', 800, 'g'],
      ['Manteca', 300, 'g'],
      ['Azúcar', 200, 'g'],
    ],
  },
  'Cupcakes de vainilla': {
    rinde: 12,
    horas: 1.5,
    insumos: [
      ['Harina 0000', 250, 'g'],
      ['Manteca', 125, 'g'],
      ['Azúcar', 200, 'g'],
      ['Huevos', 3, 'u'],
      ['Esencia de vainilla', 10, 'ml'],
      ['Pirotines', 12, 'u'],
    ],
  },
  'Alfajores de maicena': {
    rinde: 24,
    horas: 2,
    insumos: [
      ['Harina 0000', 300, 'g'],
      ['Manteca', 200, 'g'],
      ['Dulce de leche repostero', 500, 'g'],
      ['Azúcar', 100, 'g'],
      ['Huevos', 3, 'u'],
    ],
  },
};

/** Insumos de la escala de 12 de cada producto de mesa dulce; las otras escalas se derivan. */
const MESA_DULCE: Record<string, Linea[]> = {
  'Mini cupcakes': [
    ['Harina 0000', 120, 'g'],
    ['Manteca', 60, 'g'],
    ['Azúcar', 100, 'g'],
    ['Huevos', 2, 'u'],
    ['Pirotines', 12, 'u'],
  ],
  'Galletitas decoradas': [
    ['Harina 0000', 200, 'g'],
    ['Manteca', 100, 'g'],
    ['Azúcar', 120, 'g'],
  ],
  'Pop cakes': [
    ['Harina 0000', 100, 'g'],
    ['Chocolate cobertura semiamargo', 150, 'g'],
    ['Huevos', 2, 'u'],
  ],
  'Bandeja de bocaditos': [
    ['Harina 0000', 150, 'g'],
    ['Dulce de leche repostero', 200, 'g'],
    ['Manteca', 80, 'g'],
  ],
  'Shots dulces': [
    ['Crema de leche', 400, 'ml'],
    ['Chocolate cobertura semiamargo', 120, 'g'],
    ['Azúcar', 80, 'g'],
  ],
  Brigadeiros: [
    ['Chocolate cobertura semiamargo', 100, 'g'],
    ['Cacao amargo', 40, 'g'],
    ['Manteca', 30, 'g'],
  ],
};

/** Insumos adicionales de cajas y packs (receta de una sola escala que rinde 1). */
const ADICIONALES: Record<string, Linea[]> = {
  'Caja dulce clásica': [['Caja para torta', 1, 'u']],
};

export const recetasSeed: Seed = {
  nombre: 'recetas y lotes de ejemplo',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const usuario = await dataSource
      .getRepository(Usuario)
      .findOne({ where: { rol: { nombre: NombreRol.Administrador } } });
    if (!usuario) {
      console.log(
        '  Sin Administrador: no se cargan lotes ni recetas de ejemplo.',
      );
      return;
    }
    const insumos = new Map(
      (
        await dataSource
          .getRepository(Insumo)
          .find({ relations: { unidadMedida: true } })
      ).map((i) => [i.nombre, i]),
    );
    const unidades = new Map(
      (await dataSource.getRepository(UnidadMedida).find()).map((u) => [
        u.sigla,
        u,
      ]),
    );

    await dataSource.transaction(async (manager) => {
      for (const [nombre, precio, cantidad] of LOTES) {
        const insumo = insumos.get(nombre);
        if (!insumo) continue;
        if (
          await manager
            .getRepository(LoteInsumo)
            .existsBy({ insumo: { id: insumo.id } })
        ) {
          continue;
        }
        const ahora = new Date();
        const lote = await manager.getRepository(LoteInsumo).save({
          insumo,
          fechaIngreso: ahora,
          fechaVencimiento: insumo.esPerecedero ? '2027-12-31' : null,
          cantidadInicial: cantidad,
          cantidadRestante: cantidad,
          precioUnitarioCompra: precio,
          estado: EstadoLote.Vigente,
        });
        await manager.getRepository(MovimientoInsumo).save({
          lote,
          tipoMovimiento: TipoMovimientoInsumo.Ingreso,
          cantidad,
          fechaHora: ahora,
          motivo: null,
          usuario,
        });
        await manager.getRepository(HistorialPrecioInsumo).save({
          insumo,
          precioUnitario: precio,
          fechaDesde: ahora,
          fechaHasta: null,
          origen: OrigenPrecioInsumo.CompraLote,
          usuario,
        });
      }

      const crearReceta = async (
        nombreProducto: string,
        escalas: {
          rinde: number;
          horas: number;
          referencia: boolean;
          insumos: Linea[];
        }[],
      ) => {
        const producto = await manager
          .getRepository(Producto)
          .findOneBy({ nombre: nombreProducto });
        if (!producto) return;
        if (
          await manager
            .getRepository(Receta)
            .existsBy({ producto: { id: producto.id } })
        )
          return;
        const receta = await manager.getRepository(Receta).save({
          producto,
          nombre: nombreProducto,
          descripcionElaboracion: null,
        });
        for (const escala of escalas) {
          const guardada = await manager.getRepository(EscalaReceta).save({
            receta,
            unidadesRinde: escala.rinde,
            tiempoElaboracionHoras: escala.horas,
            esReferencia: escala.referencia,
          });
          for (const [insumo, cantidad, sigla] of escala.insumos) {
            await manager.getRepository(DetalleReceta).save({
              escala: guardada,
              insumo: insumos.get(insumo)!,
              unidadMedida: unidades.get(sigla)!,
              cantidadRequerida: cantidad,
            });
          }
        }
      };

      for (const [producto, receta] of Object.entries(RECETAS)) {
        await crearReceta(producto, [{ ...receta, referencia: true }]);
      }
      for (const [producto, insumosDe12] of Object.entries(MESA_DULCE)) {
        // Escalas de 6 en 6 hasta 60. Las cantidades no crecen en proporción exacta: las tandas
        // grandes aprovechan mejor los insumos.
        const escalas = [];
        for (let n = 6; n <= 60; n += 6) {
          const factor = Math.pow(n / 12, 0.95);
          escalas.push({
            rinde: n,
            horas: Math.round((0.5 + n / 24) * 100) / 100,
            referencia: n === 12,
            insumos: insumosDe12.map(([insumo, cantidad, sigla]): Linea => [
              insumo,
              sigla === 'u'
                ? Math.max(1, Math.round(cantidad * factor))
                : Math.round(cantidad * factor),
              sigla,
            ]),
          });
        }
        await crearReceta(producto, escalas);
      }
      for (const [producto, adicionales] of Object.entries(ADICIONALES)) {
        await crearReceta(producto, [
          { rinde: 1, horas: 0, referencia: true, insumos: adicionales },
        ]);
      }
    });
  },
};
