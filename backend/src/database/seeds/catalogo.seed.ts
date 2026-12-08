import { DataSource } from 'typeorm';
import { CategoriaProducto } from '../../modules/inventario-catalogo/productos/entities/categoria-producto.entity';
import { ComponenteProducto } from '../../modules/inventario-catalogo/productos/entities/componente-producto.entity';
import { ModalidadProducto } from '../../modules/inventario-catalogo/productos/entities/modalidad-producto.entity';
import {
  Producto,
  TipoProducto,
} from '../../modules/inventario-catalogo/productos/entities/producto.entity';
import { StockVidriera } from '../../modules/inventario-catalogo/stock-vidriera/entities/stock-vidriera.entity';
import { Seed } from './seed.interface';

/**
 * Datos de EJEMPLO para ver y probar la tienda. Los nombres, precios y cantidades son inventados:
 * no representan los productos reales de la pastelería.
 */

const CATEGORIAS = [
  { nombre: 'Tortas', descripcion: 'Tortas enteras o por porción.' },
  { nombre: 'Tartas', descripcion: 'Tartas enteras o por porción.' },
  {
    nombre: 'Medialunas y facturas',
    descripcion: 'Panificados dulces, por unidad o por docena.',
  },
  {
    nombre: 'Cupcakes y alfajores',
    descripcion: 'Dulces individuales y en cajas de seis.',
  },
  {
    nombre: 'Cajas dulces',
    descripcion: 'Surtidos armados con productos de la vidriera.',
  },
  { nombre: 'Packs', descripcion: 'Combinaciones para compartir.' },
  { nombre: 'Mesa dulce', descripcion: 'Productos para mesas dulces.' },
  {
    nombre: 'Cubiertas',
    descripcion: 'Precio por kilo de la cubierta de las tortas personalizadas.',
  },
];

interface ProductoEjemplo {
  nombre: string;
  descripcion: string;
  categoria: string;
  tipoProducto: TipoProducto;
  unidadBase: string;
  vendeEnVidriera: boolean;
  vendeEnMesaDulce: boolean;
  activo?: boolean;
  /** Ruta de su imagen. Sin ella se usa `/catalogo/<nombre>.jpg`. */
  imagen?: string;
  presentaciones: { nombre: string; unidadesBase: number; precio: number }[];
  /** Unidades base en la vidriera (solo productos elaborados de vidriera). */
  stock?: number;
  /** De qué se compone (solo cajas y packs). El componente debe figurar antes en la lista. */
  componentes?: { producto: string; cantidad: number }[];
}

const PRODUCTOS: ProductoEjemplo[] = [
  // Elaborados de vidriera (primero, porque cajas y packs los usan como componentes)
  {
    nombre: 'Chocotorta',
    descripcion:
      'La clásica argentina: capas de galletitas de chocolate, dulce de leche y crema.',
    categoria: 'Tortas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Porción', unidadesBase: 1, precio: 3200 },
      { nombre: 'Entera', unidadesBase: 8, precio: 24000 },
    ],
    stock: 24,
  },
  {
    nombre: 'Torta Oreo',
    descripcion:
      'Bizcocho de chocolate, crema de queso y trozos de galletitas Oreo.',
    categoria: 'Tortas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Porción', unidadesBase: 1, precio: 3400 },
      { nombre: 'Entera', unidadesBase: 8, precio: 26000 },
    ],
    // Alcanza para porciones pero no para una torta entera.
    stock: 5,
  },
  {
    nombre: 'Torta Rogel',
    descripcion: 'Capas crocantes de masa, dulce de leche y merengue italiano.',
    categoria: 'Tortas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Porción', unidadesBase: 1, precio: 3300 },
      { nombre: 'Entera', unidadesBase: 8, precio: 25000 },
    ],
    stock: 0,
  },
  {
    nombre: 'Torta de Frutos Rojos',
    descripcion: 'Bizcochuelo de vainilla, crema chantilly y frutos rojos.',
    categoria: 'Tortas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Porción', unidadesBase: 1, precio: 3700 },
      { nombre: 'Entera', unidadesBase: 8, precio: 28000 },
    ],
    stock: 16,
  },
  {
    // Ejemplo de producto desactivado: no debe aparecer en la tienda.
    nombre: 'Torta Selva Negra',
    descripcion: 'Torta de temporada que ya no se ofrece.',
    categoria: 'Tortas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    activo: false,
    presentaciones: [{ nombre: 'Entera', unidadesBase: 8, precio: 29000 }],
    stock: 8,
  },
  {
    nombre: 'Tarta de Limón',
    descripcion: 'Base de masa sablée, crema de limón y merengue flameado.',
    categoria: 'Tartas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Porción', unidadesBase: 1, precio: 2000 },
      { nombre: 'Entera', unidadesBase: 8, precio: 15000 },
    ],
    stock: 16,
  },
  {
    nombre: 'Tarta de Frutilla',
    descripcion: 'Masa sablée, crema pastelera y frutillas frescas.',
    categoria: 'Tartas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'porción',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Porción', unidadesBase: 1, precio: 2100 },
      { nombre: 'Entera', unidadesBase: 8, precio: 16000 },
    ],
    stock: 8,
  },
  {
    nombre: 'Medialunas de manteca',
    descripcion: 'Hojaldradas, livianas y bañadas en almíbar.',
    categoria: 'Medialunas y facturas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'unidad',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Unidad', unidadesBase: 1, precio: 700 },
      { nombre: 'Docena', unidadesBase: 12, precio: 7800 },
    ],
    stock: 30,
  },
  {
    nombre: 'Pastelitos de membrillo',
    descripcion: 'Hojaldre crocante relleno de dulce de membrillo.',
    categoria: 'Medialunas y facturas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'unidad',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Unidad', unidadesBase: 1, precio: 600 },
      { nombre: 'Docena', unidadesBase: 12, precio: 6600 },
    ],
    stock: 40,
  },
  {
    nombre: 'Cupcakes de vainilla',
    descripcion:
      'Bizcocho esponjoso de vainilla con crema de manteca decorada.',
    categoria: 'Cupcakes y alfajores',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'unidad',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Unidad', unidadesBase: 1, precio: 2500 },
      { nombre: 'Caja x6', unidadesBase: 6, precio: 13500 },
    ],
    stock: 12,
  },
  {
    nombre: 'Alfajores de maicena',
    descripcion: 'Tapas delicadas de maicena, dulce de leche y coco rallado.',
    categoria: 'Cupcakes y alfajores',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'unidad',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [
      { nombre: 'Unidad', unidadesBase: 1, precio: 1200 },
      { nombre: 'Caja x6', unidadesBase: 6, precio: 6800 },
    ],
    stock: 60,
  },
  // Cajas y packs: su disponibilidad sale del stock de sus componentes.
  {
    nombre: 'Caja dulce clásica',
    descripcion: 'Seis alfajores de maicena y dos cupcakes de vainilla.',
    categoria: 'Cajas dulces',
    tipoProducto: TipoProducto.Compuesto,
    unidadBase: 'caja',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [{ nombre: 'Caja', unidadesBase: 1, precio: 17000 }],
    componentes: [
      { producto: 'Alfajores de maicena', cantidad: 6 },
      { producto: 'Cupcakes de vainilla', cantidad: 2 },
    ],
  },
  {
    nombre: 'Pack desayuno',
    descripcion: 'Seis medialunas de manteca y cuatro pastelitos de membrillo.',
    categoria: 'Packs',
    tipoProducto: TipoProducto.Compuesto,
    unidadBase: 'pack',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [{ nombre: 'Pack', unidadesBase: 1, precio: 9500 }],
    componentes: [
      { producto: 'Medialunas de manteca', cantidad: 6 },
      { producto: 'Pastelitos de membrillo', cantidad: 4 },
    ],
  },
  {
    // La Torta Rogel no tiene stock: este pack queda "Sin stock".
    nombre: 'Pack tarta y torta',
    descripcion: 'Dos porciones de Torta Rogel y dos de Tarta de Limón.',
    categoria: 'Packs',
    tipoProducto: TipoProducto.Compuesto,
    unidadBase: 'pack',
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    presentaciones: [{ nombre: 'Pack', unidadesBase: 1, precio: 11500 }],
    componentes: [
      { producto: 'Torta Rogel', cantidad: 2 },
      { producto: 'Tarta de Limón', cantidad: 2 },
    ],
  },
  {
    // Solo mesa dulce: no aparece en el catálogo de la tienda.
    nombre: 'Mini cupcakes',
    descripcion: 'Cupcakes pequeños para mesas dulces, vendidos por docena.',
    categoria: 'Mesa dulce',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'unidad',
    vendeEnVidriera: false,
    vendeEnMesaDulce: true,
    presentaciones: [{ nombre: 'Docena', unidadesBase: 12, precio: 14400 }],
  },
  // Resto de la mesa dulce. Precios por docena inventados (la entrevista solo aclara que son fijos).
  ...[
    ['Galletitas decoradas', 'Galletitas de manteca decoradas a mano.', 9600],
    [
      'Pop cakes',
      'Bocaditos de bizcochuelo en palito, bañados en chocolate.',
      18000,
    ],
    [
      'Bandeja de bocaditos',
      'Bocaditos dulces surtidos para compartir.',
      12000,
    ],
    ['Shots dulces', 'Postre en vaso, en porciones individuales.', 16800],
    ['Brigadeiros', 'Bolitas de chocolate y leche condensada.', 10800],
  ].map(([nombre, descripcion, precio]): ProductoEjemplo => ({
    nombre: nombre as string,
    descripcion: descripcion as string,
    categoria: 'Mesa dulce',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'unidad',
    vendeEnVidriera: false,
    vendeEnMesaDulce: true,
    imagen: '/catalogo/sin-imagen.svg',
    presentaciones: [
      { nombre: 'Docena', unidadesBase: 12, precio: precio as number },
    ],
  })),
  // Cubiertas de las tortas personalizadas: precio por kilo (valores de la entrevista a la dueña).
  // No se venden en la tienda: solo sirven para estimar el precio de una solicitud.
  {
    nombre: 'Cubierta de crema',
    descripcion: 'Precio por kilo de torta con cubierta de crema.',
    categoria: 'Cubiertas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'kilo',
    vendeEnVidriera: false,
    vendeEnMesaDulce: false,
    imagen: '/catalogo/sin-imagen.svg',
    presentaciones: [{ nombre: 'Kilo', unidadesBase: 1, precio: 38000 }],
  },
  {
    nombre: 'Cubierta de pasta de azúcar',
    descripcion: 'Precio por kilo de torta con cubierta de pasta de azúcar.',
    categoria: 'Cubiertas',
    tipoProducto: TipoProducto.Elaborado,
    unidadBase: 'kilo',
    vendeEnVidriera: false,
    vendeEnMesaDulce: false,
    imagen: '/catalogo/sin-imagen.svg',
    presentaciones: [{ nombre: 'Kilo', unidadesBase: 1, precio: 49000 }],
  },
];

/** "Torta de Frutos Rojos" -> "torta-de-frutos-rojos". Nombre del archivo de su imagen. */
export function nombreDeArchivo(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const catalogoSeed: Seed = {
  nombre: 'catálogo de ejemplo',
  async ejecutar(dataSource: DataSource): Promise<void> {
    await dataSource.transaction(async (manager) => {
      const categorias = new Map<string, CategoriaProducto>();
      for (const datos of CATEGORIAS) {
        const existente = await manager.findOneBy(CategoriaProducto, {
          nombre: datos.nombre,
        });
        categorias.set(
          datos.nombre,
          existente ??
            (await manager.save(manager.create(CategoriaProducto, datos))),
        );
      }

      const productos = new Map<string, Producto>();
      for (const datos of PRODUCTOS) {
        const existente = await manager.findOneBy(Producto, {
          nombre: datos.nombre,
        });
        if (existente) {
          productos.set(datos.nombre, existente);
          continue;
        }

        const producto = await manager.save(
          manager.create(Producto, {
            nombre: datos.nombre,
            descripcion: datos.descripcion,
            // Las imágenes de ejemplo viven en el frontend (public/catalogo).
            imagenes: [
              datos.imagen ?? `/catalogo/${nombreDeArchivo(datos.nombre)}.jpg`,
            ],
            tipoProducto: datos.tipoProducto,
            vendeEnVidriera: datos.vendeEnVidriera,
            vendeEnMesaDulce: datos.vendeEnMesaDulce,
            unidadBase: datos.unidadBase,
            porcentajeGastosIndirectos: 10,
            porcentajeMargen: 50,
            activo: datos.activo ?? true,
            categoria: categorias.get(datos.categoria),
          }),
        );
        productos.set(datos.nombre, producto);

        for (const p of datos.presentaciones) {
          await manager.save(
            manager.create(ModalidadProducto, {
              nombre: p.nombre,
              unidadesBase: p.unidadesBase,
              precioVenta: p.precio,
              producto,
            }),
          );
        }
        for (const c of datos.componentes ?? []) {
          await manager.save(
            manager.create(ComponenteProducto, {
              cantidad: c.cantidad,
              producto,
              componente: productos.get(c.producto),
            }),
          );
        }
        if (datos.stock !== undefined) {
          await manager.save(
            manager.create(StockVidriera, {
              cantidadDisponible: datos.stock,
              fechaUltimaActualizacion: new Date(),
              productoId: producto.id,
            }),
          );
        }
      }
    });
    console.log(
      '  Catálogo de ejemplo al día (lo que ya existía no se modifica).',
    );
  },
};
