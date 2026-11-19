import { DataSource } from 'typeorm';
import { Insumo } from '../../modules/inventario-catalogo/insumos/entities/insumo.entity';
import {
  SiglaUnidad,
  UnidadMedida,
} from '../../modules/inventario-catalogo/insumos/entities/unidad-medida.entity';
import { Proveedor } from '../../modules/inventario-catalogo/proveedores/entities/proveedor.entity';
import { Seed } from './seed.interface';

/**
 * Datos de EJEMPLO del depósito: proveedores e insumos inventados. Los correos usan el dominio
 * reservado `.example`, así que una solicitud de cotización de prueba nunca le llega a nadie.
 */

const PROVEEDORES = [
  {
    nombre: 'Distribuidora El Molino',
    contacto: 'Carlos Benítez',
    email: 'ventas@elmolino.example',
    telefono: '3751420101',
    observaciones: 'Harinas, azúcar y secos. Entrega los martes.',
  },
  {
    nombre: 'Lácteos del Alto Paraná',
    contacto: 'Marta Kunz',
    email: 'pedidos@lacteosaltoparana.example',
    telefono: '3751420202',
    observaciones: 'Leche, crema, manteca y huevos. Entrega lunes y jueves.',
  },
  {
    nombre: 'Cotillón y Packaging Eldorado',
    contacto: null,
    email: 'contacto@packagingeldorado.example',
    telefono: '3751420303',
    observaciones: 'Cajas, bandejas y pirotines.',
  },
];

interface InsumoEjemplo {
  nombre: string;
  descripcion?: string;
  unidad: SiglaUnidad;
  esPerecedero: boolean;
  proveedor: string | null;
  minimo?: number;
  maximo?: number;
}

const INSUMOS: InsumoEjemplo[] = [
  {
    nombre: 'Harina 0000',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: 'Distribuidora El Molino',
    minimo: 10,
    maximo: 50,
  },
  {
    nombre: 'Azúcar',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: false,
    proveedor: 'Distribuidora El Molino',
    minimo: 5,
    maximo: 25,
  },
  {
    nombre: 'Cacao amargo',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: false,
    proveedor: 'Distribuidora El Molino',
    minimo: 1,
    maximo: 5,
  },
  {
    nombre: 'Chocolate cobertura semiamargo',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: false,
    proveedor: 'Distribuidora El Molino',
    minimo: 2,
    maximo: 8,
  },
  {
    nombre: 'Manteca',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: 'Lácteos del Alto Paraná',
    minimo: 3,
    maximo: 12,
  },
  {
    nombre: 'Leche entera',
    unidad: SiglaUnidad.Litro,
    esPerecedero: true,
    proveedor: 'Lácteos del Alto Paraná',
    minimo: 5,
    maximo: 20,
  },
  {
    nombre: 'Crema de leche',
    unidad: SiglaUnidad.Litro,
    esPerecedero: true,
    proveedor: 'Lácteos del Alto Paraná',
    minimo: 2,
    maximo: 10,
  },
  {
    nombre: 'Dulce de leche repostero',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: 'Lácteos del Alto Paraná',
    minimo: 3,
    maximo: 15,
  },
  {
    nombre: 'Huevos',
    unidad: SiglaUnidad.Unidad,
    esPerecedero: true,
    proveedor: 'Lácteos del Alto Paraná',
    minimo: 30,
    maximo: 180,
  },
  {
    nombre: 'Esencia de vainilla',
    unidad: SiglaUnidad.Mililitro,
    esPerecedero: false,
    proveedor: null,
  },
  {
    nombre: 'Polvo de hornear',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: false,
    proveedor: 'Distribuidora El Molino',
  },
  {
    nombre: 'Café instantáneo',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: false,
    proveedor: 'Distribuidora El Molino',
  },
  {
    nombre: 'Limones',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: null,
  },
  {
    nombre: 'Masa de hojaldre',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: null,
  },
  {
    nombre: 'Frutos rojos congelados',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: null,
  },
  {
    nombre: 'Frutillas',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: null,
  },
  {
    nombre: 'Pasta de avellanas y cacao',
    descripcion: 'Para el relleno "Nutella".',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: 'Distribuidora El Molino',
  },
  {
    nombre: 'Galletitas de chocolate rellenas',
    descripcion: 'Para el relleno "Crema Oreo".',
    unidad: SiglaUnidad.Kilogramo,
    esPerecedero: true,
    proveedor: 'Distribuidora El Molino',
  },
  {
    nombre: 'Caja para torta',
    descripcion: 'Caja de cartón blanca de 30 × 30 cm.',
    unidad: SiglaUnidad.Unidad,
    esPerecedero: false,
    proveedor: 'Cotillón y Packaging Eldorado',
    minimo: 10,
    maximo: 60,
  },
  {
    nombre: 'Pirotines',
    unidad: SiglaUnidad.Unidad,
    esPerecedero: false,
    proveedor: 'Cotillón y Packaging Eldorado',
    minimo: 50,
    maximo: 300,
  },
];

/** Datos de ejemplo: proveedores e insumos del depósito. Necesita las unidades de medida. */
export const inventarioSeed: Seed = {
  nombre: 'inventario de ejemplo',
  async ejecutar(dataSource: DataSource): Promise<void> {
    const proveedores = dataSource.getRepository(Proveedor);
    for (const proveedor of PROVEEDORES) {
      if (!(await proveedores.existsBy({ nombre: proveedor.nombre }))) {
        await proveedores.save(proveedores.create(proveedor));
      }
    }

    const insumos = dataSource.getRepository(Insumo);
    const unidades = dataSource.getRepository(UnidadMedida);
    for (const ejemplo of INSUMOS) {
      if (await insumos.existsBy({ nombre: ejemplo.nombre })) continue;
      await insumos.save(
        insumos.create({
          nombre: ejemplo.nombre,
          descripcion: ejemplo.descripcion ?? null,
          esPerecedero: ejemplo.esPerecedero,
          stockMinimo: ejemplo.minimo ?? null,
          stockMaximo: ejemplo.maximo ?? null,
          unidadMedida: await unidades.findOneByOrFail({
            sigla: ejemplo.unidad,
          }),
          proveedorPrincipal: ejemplo.proveedor
            ? await proveedores.findOneByOrFail({ nombre: ejemplo.proveedor })
            : null,
        }),
      );
    }
  },
};
