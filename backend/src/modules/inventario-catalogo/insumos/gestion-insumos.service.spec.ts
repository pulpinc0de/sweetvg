import type { DataSource, EntityManager } from 'typeorm';
import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import type { Proveedor } from '../proveedores/entities/proveedor.entity';
import type { ProveedoresService } from '../proveedores/proveedores.service';
import type { Insumo } from './entities/insumo.entity';
import type { UnidadMedida } from './entities/unidad-medida.entity';
import type { AvisosDeStockBajo } from './avisos-stock-bajo';
import { GestionInsumosService } from './gestion-insumos.service';
import type { InsumosService } from './insumos.service';
import type { LotesService } from './lotes.service';
import type { RecetasService } from '../recetas/recetas.service';
import type { ProductosService } from '../productos/productos.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';

const kilo = { id: 'kg', nombre: 'Kilogramo', sigla: 'kg' } as UnidadMedida;

function crearInsumo(cambios: Partial<Insumo> = {}): Insumo {
  return {
    id: 'i1',
    nombre: 'Harina',
    descripcion: null,
    stockMinimo: null,
    stockMaximo: null,
    esPerecedero: true,
    activo: true,
    unidadMedida: kilo,
    proveedores: [],
    ...cambios,
  } as Insumo;
}

const proveedorActivo = { id: 'p1', nombre: 'Molino', activo: true };

const datosValidos = {
  nombre: 'Harina',
  unidadMedidaId: 'kg',
  esPerecedero: true,
};

describe('GestionInsumosService', () => {
  let insumos: jest.Mocked<
    Pick<
      InsumosService,
      | 'crear'
      | 'actualizar'
      | 'buscarPorId'
      | 'buscarPorNombre'
      | 'buscarUnidad'
      | 'bloquear'
      | 'cambiarActivo'
      | 'cambiarProveedores'
    >
  >;
  let proveedores: jest.Mocked<Pick<ProveedoresService, 'buscarPorId'>>;
  let lotes: jest.Mocked<
    Pick<
      LotesService,
      | 'stockPorInsumo'
      | 'precioVigentePorInsumo'
      | 'lotesConSaldo'
      | 'tieneLotes'
    >
  >;
  let recetas: { productosQueUsan: jest.Mock; usosDelInsumo: jest.Mock };
  let servicio: GestionInsumosService;
  let avisosDeStockBajo: { notificar: jest.Mock };
  const manager = {} as EntityManager;

  beforeEach(() => {
    insumos = {
      crear: jest.fn().mockResolvedValue(crearInsumo()),
      actualizar: jest.fn().mockResolvedValue(undefined),
      buscarPorId: jest.fn().mockResolvedValue(crearInsumo()),
      buscarPorNombre: jest.fn().mockResolvedValue(null),
      buscarUnidad: jest.fn().mockResolvedValue(kilo),
      bloquear: jest.fn().mockResolvedValue(crearInsumo()),
      cambiarActivo: jest.fn().mockResolvedValue(undefined),
      cambiarProveedores: jest.fn().mockResolvedValue(undefined),
    };
    proveedores = {
      buscarPorId: jest
        .fn()
        .mockResolvedValue(proveedorActivo as unknown as Proveedor),
    };
    const dataSource = {
      transaction: jest.fn((trabajo: (m: EntityManager) => unknown) =>
        trabajo(manager),
      ),
    } as unknown as DataSource;
    lotes = {
      stockPorInsumo: jest.fn().mockResolvedValue(new Map()),
      precioVigentePorInsumo: jest.fn().mockResolvedValue(new Map()),
      lotesConSaldo: jest.fn().mockResolvedValue([]),
      tieneLotes: jest.fn().mockResolvedValue(false),
    };
    recetas = {
      productosQueUsan: jest.fn().mockResolvedValue([]),
      usosDelInsumo: jest.fn().mockResolvedValue([]),
    };
    const productos = {
      listarPorIds: jest.fn((ids: string[]) =>
        Promise.resolve(
          ids.length > 0
            ? [{ id: 'p1', nombre: 'Chocotorta', activo: true }]
            : [],
        ),
      ),
    };
    const configuracion = {
      obtener: jest.fn().mockResolvedValue({ diasAlertaVencimiento: 15 }),
    };
    avisosDeStockBajo = {
      notificar: jest.fn().mockResolvedValue(['Se pidió cotización a Molino.']),
    };
    servicio = new GestionInsumosService(
      dataSource,
      insumos as unknown as InsumosService,
      proveedores as unknown as ProveedoresService,
      lotes as unknown as LotesService,
      configuracion as unknown as ConfiguracionService,
      recetas as unknown as RecetasService,
      productos as unknown as ProductosService,
      avisosDeStockBajo as unknown as AvisosDeStockBajo,
    );
  });

  describe('modificar la unidad', () => {
    const litro = { id: 'l', nombre: 'Litro', sigla: 'l' } as UnidadMedida;

    it('la cambia si el insumo todavía no tiene lotes', async () => {
      insumos.buscarUnidad.mockResolvedValue(litro);
      await servicio.modificar('i1', { ...datosValidos, unidadMedidaId: 'l' });
      expect(insumos.actualizar).toHaveBeenCalledWith(
        'i1',
        expect.objectContaining({ unidadMedida: litro }),
      );
    });

    it('no la cambia si ya tiene lotes', async () => {
      lotes.tieneLotes.mockResolvedValue(true);
      await expect(
        servicio.modificar('i1', { ...datosValidos, unidadMedidaId: 'l' }),
      ).rejects.toMatchObject({ campo: 'unidadMedidaId' });
      expect(insumos.actualizar).not.toHaveBeenCalled();
    });
  });

  describe('registrar', () => {
    it('crea el insumo con su unidad, sus proveedores y los umbrales', async () => {
      await servicio.registrar({
        ...datosValidos,
        descripcion: '',
        proveedorIds: ['p1'],
        stockMinimo: 5,
        stockMaximo: 20,
      });
      expect(insumos.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          nombre: 'Harina',
          descripcion: null,
          unidadMedida: kilo,
          proveedores: [proveedorActivo],
          stockMinimo: 5,
          stockMaximo: 20,
        }),
      );
    });

    it('sin umbrales los deja vacíos', async () => {
      await servicio.registrar(datosValidos);
      expect(insumos.crear).toHaveBeenCalledWith(
        expect.objectContaining({ stockMinimo: null, stockMaximo: null }),
      );
    });

    it.each([
      [{ stockMinimo: 5 }, 'stockMaximo'],
      [{ stockMaximo: 5 }, 'stockMinimo'],
      [{ stockMinimo: 5, stockMaximo: 5 }, 'stockMinimo'],
      [{ stockMinimo: 9, stockMaximo: 3 }, 'stockMinimo'],
    ])('rechaza umbrales inconsistentes (%o)', async (umbrales, campo) => {
      const error = await servicio
        .registrar({ ...datosValidos, ...umbrales })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ErrorDeCampo);
      expect((error as ErrorDeCampo).campo).toBe(campo);
      expect(insumos.crear).not.toHaveBeenCalled();
    });

    it('no repite el nombre', async () => {
      insumos.buscarPorNombre.mockResolvedValue(crearInsumo({ id: 'otro' }));
      await expect(servicio.registrar(datosValidos)).rejects.toMatchObject({
        campo: 'nombre',
      });
    });

    it('no acepta un proveedor dado de baja', async () => {
      proveedores.buscarPorId.mockResolvedValue({
        ...proveedorActivo,
        activo: false,
      } as unknown as Proveedor);
      await expect(
        servicio.registrar({ ...datosValidos, proveedorIds: ['p1'] }),
      ).rejects.toMatchObject({ campo: 'proveedorIds' });
    });
  });

  describe('modificar', () => {
    const cambios = { ...datosValidos, nombre: 'Harina 000' };

    it('sin la lista no toca los proveedores; con la lista los reemplaza, y vacía los quita', async () => {
      const proveedor = proveedorActivo as unknown as Proveedor;
      insumos.buscarPorId.mockResolvedValue(
        crearInsumo({ proveedores: [proveedor] }),
      );

      await servicio.modificar('i1', cambios);
      expect(insumos.cambiarProveedores).not.toHaveBeenCalled();

      await servicio.modificar('i1', { ...cambios, proveedorIds: ['p1'] });
      expect(insumos.cambiarProveedores).toHaveBeenLastCalledWith('i1', [
        proveedor,
      ]);

      await servicio.modificar('i1', { ...cambios, proveedorIds: [] });
      expect(insumos.cambiarProveedores).toHaveBeenLastCalledWith('i1', []);
    });

    it('conserva un proveedor que ya tenía aunque se haya dado de baja, pero no agrega uno inactivo', async () => {
      const inactivo = {
        ...proveedorActivo,
        activo: false,
      } as unknown as Proveedor;
      proveedores.buscarPorId.mockResolvedValue(inactivo);
      insumos.buscarPorId.mockResolvedValue(
        crearInsumo({ proveedores: [inactivo] }),
      );
      await servicio.modificar('i1', { ...cambios, proveedorIds: ['p1'] });
      expect(insumos.cambiarProveedores).toHaveBeenLastCalledWith('i1', [
        inactivo,
      ]);

      insumos.buscarPorId.mockResolvedValue(crearInsumo());
      await expect(
        servicio.modificar('i1', { ...cambios, proveedorIds: ['p1'] }),
      ).rejects.toMatchObject({ campo: 'proveedorIds' });
    });

    it('puede conservar su propio nombre', async () => {
      insumos.buscarPorNombre.mockResolvedValue(crearInsumo());
      await expect(
        servicio.modificar('i1', datosValidos),
      ).resolves.toBeDefined();
    });

    it('no modifica un insumo dado de baja', async () => {
      insumos.buscarPorId.mockResolvedValue(crearInsumo({ activo: false }));
      await expect(servicio.modificar('i1', cambios)).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
      expect(insumos.actualizar).not.toHaveBeenCalled();
    });
  });

  describe('insumo usado en recetas', () => {
    it('no se da de baja si está en la receta de un producto activo', async () => {
      recetas.productosQueUsan.mockResolvedValue(['p1']);
      await expect(servicio.darDeBaja('i1')).rejects.toMatchObject({
        mensaje: expect.stringContaining('Chocotorta') as string,
      });
      expect(insumos.cambiarActivo).not.toHaveBeenCalled();
    });

    it('no cambia de unidad si está en una receta', async () => {
      recetas.productosQueUsan.mockResolvedValue(['p1']);
      await expect(
        servicio.modificar('i1', { ...datosValidos, unidadMedidaId: 'l' }),
      ).rejects.toMatchObject({ campo: 'unidadMedidaId' });
    });
  });

  describe('darDeBaja', () => {
    it('lo marca como inactivo', async () => {
      await servicio.darDeBaja('i1');
      expect(insumos.cambiarActivo).toHaveBeenCalledWith('i1', false, manager);
    });

    it('no lo da de baja dos veces', async () => {
      insumos.bloquear.mockResolvedValue(crearInsumo({ activo: false }));
      await expect(servicio.darDeBaja('i1')).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
      expect(insumos.cambiarActivo).not.toHaveBeenCalled();
    });
  });

  describe('reactivar', () => {
    it('lo reactiva sin aviso si tiene algún proveedor activo', async () => {
      insumos.bloquear.mockResolvedValue(crearInsumo({ activo: false }));
      insumos.buscarPorId.mockResolvedValue(
        crearInsumo({
          activo: false,
          proveedores: [proveedorActivo as unknown as Proveedor],
        }),
      );
      const resultado = await servicio.reactivar('i1');
      expect(insumos.cambiarActivo).toHaveBeenCalledWith('i1', true, manager);
      expect(resultado.aviso).toBeNull();
    });

    it('si todos sus proveedores se dieron de baja, lo reactiva y avisa que no se le va a pedir cotización', async () => {
      insumos.bloquear.mockResolvedValue(crearInsumo({ activo: false }));
      insumos.buscarPorId.mockResolvedValue(
        crearInsumo({
          activo: false,
          proveedores: [
            { ...proveedorActivo, activo: false } as unknown as Proveedor,
          ],
        }),
      );
      const resultado = await servicio.reactivar('i1');
      expect(insumos.cambiarActivo).toHaveBeenCalledWith('i1', true, manager);
      expect(resultado.aviso).toContain(
        'Ninguno de sus proveedores está activo',
      );
    });

    it('no reactiva un insumo activo', async () => {
      await expect(servicio.reactivar('i1')).rejects.toBeInstanceOf(
        ErrorDeNegocio,
      );
      expect(insumos.cambiarActivo).not.toHaveBeenCalled();
    });
  });

  describe('configurar umbrales', () => {
    it('si el nuevo mínimo queda por encima del stock, avisa y pide cotización', async () => {
      insumos.buscarPorId.mockResolvedValue(
        crearInsumo({ stockMinimo: 1, stockMaximo: 5 }),
      );
      lotes.stockPorInsumo.mockResolvedValue(new Map([['i1', 2]]));

      const resultado = await servicio.configurarUmbrales('i1', {
        stockMinimo: 3,
        stockMaximo: 10,
      });

      expect(avisosDeStockBajo.notificar).toHaveBeenCalledWith(['i1']);
      expect(resultado.avisos).toEqual([
        'Harina quedó por debajo de su nuevo stock mínimo (hay 2 kg; el mínimo es 3 kg).',
        'Se pidió cotización a Molino.',
      ]);
    });

    it('si ya estaba por debajo del mínimo anterior, no vuelve a pedir', async () => {
      insumos.buscarPorId.mockResolvedValue(
        crearInsumo({ stockMinimo: 3, stockMaximo: 10 }),
      );
      lotes.stockPorInsumo.mockResolvedValue(new Map([['i1', 2]]));

      const resultado = await servicio.configurarUmbrales('i1', {
        stockMinimo: 4,
        stockMaximo: 10,
      });

      expect(avisosDeStockBajo.notificar).not.toHaveBeenCalled();
      expect(resultado.avisos).toEqual([]);
    });
  });
});
