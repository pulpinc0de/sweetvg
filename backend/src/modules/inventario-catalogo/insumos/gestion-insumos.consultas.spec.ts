import type { DataSource } from 'typeorm';
import { instanteLocal } from '../../../common/utils/fechas';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ProductosService } from '../productos/productos.service';
import type { ProveedoresService } from '../proveedores/proveedores.service';
import type { RecetasService } from '../recetas/recetas.service';
import type { AvisosDeStockBajo } from './avisos-stock-bajo';
import { Semaforo } from './dto/consultar-existencias.dto';
import { GestionInsumosService } from './gestion-insumos.service';
import type { InsumosService } from './insumos.service';
import type { LotesService } from './lotes.service';

const AHORA = instanteLocal('2026-11-20', '10:00');

const insumo = (id: string, datos: object = {}) => ({
  id,
  nombre: id,
  descripcion: null,
  esPerecedero: true,
  activo: true,
  stockMinimo: 5 as number | null,
  stockMaximo: 20,
  unidadMedida: { id: 'kg', nombre: 'Kilogramo', sigla: 'kg' },
  proveedores: [
    { id: 'p2', nombre: 'Zeta', activo: true },
    { id: 'p1', nombre: 'Alfa', activo: true },
  ] as object[] | undefined,
  ...datos,
});

const uso = (producto: string | null, unidadesRinde: number) => ({
  cantidadRequerida: 1,
  unidadMedida: { sigla: 'kg' },
  escala: {
    unidadesRinde,
    esReferencia: false,
    receta: {
      producto: producto
        ? { id: producto, nombre: producto, activo: true, unidadBase: 'u' }
        : null,
    },
  },
});

describe('GestionInsumosService: consultas', () => {
  let insumos: Record<string, jest.Mock>;
  let lotes: Record<string, jest.Mock>;
  let recetas: { productosQueUsan: jest.Mock; usosDelInsumo: jest.Mock };
  let productos: { listarPorIds: jest.Mock };
  let servicio: GestionInsumosService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    insumos = {
      listarUnidades: jest
        .fn()
        .mockResolvedValue([
          { id: 'kg', nombre: 'Kilogramo', sigla: 'kg', extra: 1 },
        ]),
      buscar: jest.fn().mockResolvedValue({
        filas: [
          insumo('azucar', { proveedores: undefined }),
          insumo('harina'),
          insumo('cacao', { stockMinimo: null }),
        ],
        total: 3,
      }),
      buscarPorId: jest.fn().mockResolvedValue(insumo('harina')),
      bloquear: jest.fn().mockResolvedValue(null),
      buscarPorNombre: jest.fn().mockResolvedValue(null),
      buscarUnidad: jest.fn().mockResolvedValue(null),
    };
    lotes = {
      stockPorInsumo: jest.fn().mockResolvedValue(new Map([['azucar', 10]])),
      precioVigentePorInsumo: jest.fn().mockResolvedValue(new Map()),
      lotesConSaldo: jest.fn().mockResolvedValue([]),
      tieneLotes: jest.fn().mockResolvedValue(false),
      alertasDeVencimiento: jest
        .fn()
        .mockResolvedValue(
          new Map([['azucar', { porVencer: true, vencidos: true }]]),
        ),
    };
    recetas = {
      productosQueUsan: jest.fn().mockResolvedValue([]),
      usosDelInsumo: jest.fn().mockResolvedValue([]),
    };
    productos = { listarPorIds: jest.fn().mockResolvedValue([]) };
    servicio = new GestionInsumosService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      insumos as unknown as InsumosService,
      {} as ProveedoresService,
      lotes as unknown as LotesService,
      {
        obtener: jest.fn().mockResolvedValue({ diasAlertaVencimiento: 15 }),
      } as unknown as ConfiguracionService,
      recetas as unknown as RecetasService,
      productos as unknown as ProductosService,
      { notificar: jest.fn() } as unknown as AvisosDeStockBajo,
    );
  });

  afterEach(() => jest.useRealTimers());

  it('lista las unidades de medida', async () => {
    await expect(servicio.unidades()).resolves.toEqual([
      { id: 'kg', nombre: 'Kilogramo', sigla: 'kg' },
    ]);
  });

  it.each([
    [{}, undefined, 1],
    [{ estado: 'Activo', pagina: 2, limite: 5 }, true, 2],
    [{ estado: 'Inactivo' }, false, 1],
  ] as const)('busca con %j', async (filtros, activo, pagina) => {
    const respuesta = await servicio.buscar(filtros);

    expect(insumos.buscar).toHaveBeenCalledWith(
      expect.objectContaining({ activo, pagina }),
    );
    expect(respuesta.items.map((i) => i.stockActual)).toEqual([10, 0, 0]);
    expect(respuesta.items[0].proveedores).toEqual([]);
    expect(respuesta.items[1].proveedores.map((p) => p.nombre)).toEqual([
      'Alfa',
      'Zeta',
    ]);
  });

  it.each([
    [{ bajoStock: true }, undefined],
    [{ bajoStock: true, estado: 'Activo' as const }, true],
  ])('filtra los que están bajo el mínimo (%j)', async (filtros, activo) => {
    const respuesta = await servicio.buscar(filtros);

    expect(insumos.buscar).toHaveBeenCalledWith(
      expect.objectContaining({ activo }),
    );
    expect(respuesta).toMatchObject({ total: 1, pagina: 1 });
    expect(respuesta.items[0].id).toBe('harina');
  });

  it('resume el stock bajo', async () => {
    await expect(servicio.resumenStockBajo()).resolves.toEqual({
      bajoMinimo: 1,
      nombres: ['harina'],
    });
  });

  describe('existencias', () => {
    it('muestra primero los que están en rojo', async () => {
      const filas = await servicio.existencias({});

      expect(filas.map((f) => f.id)).toEqual(['harina', 'azucar', 'cacao']);
      expect(filas[1]).toMatchObject({
        tieneLotesPorVencer: true,
        tieneLotesVencidos: true,
      });
      expect(filas[0]).toMatchObject({
        stockActual: 0,
        tieneLotesPorVencer: false,
        tieneLotesVencidos: false,
      });
    });

    it('filtra por semáforo', async () => {
      const filas = await servicio.existencias({ semaforo: Semaforo.Rojo });

      expect(filas.map((f) => f.id)).toEqual(['harina']);
    });
  });

  describe('ficha', () => {
    it('muestra sus lotes y en qué recetas está', async () => {
      lotes.lotesConSaldo.mockResolvedValue([
        { id: 'l1', fechaVencimiento: null, proveedor: null },
        {
          id: 'l2',
          fechaVencimiento: '2026-11-25',
          proveedor: { id: 'p1', nombre: 'Alfa' },
        },
      ]);
      lotes.tieneLotes.mockResolvedValue(true);
      lotes.precioVigentePorInsumo.mockResolvedValue(new Map([['harina', 90]]));
      recetas.usosDelInsumo.mockResolvedValue([
        uso('Torta', 12),
        uso('Torta', 6),
        uso('Alfajor', 6),
        uso(null, 1),
      ]);

      const ficha = await servicio.ficha('harina');

      expect(ficha.precioVigente).toBe(90);
      expect(ficha.lotes.map((l) => l.proveedor?.nombre ?? null)).toEqual([
        null,
        'Alfa',
      ]);
      expect(ficha.recetas.map((r) => r.producto.nombre)).toEqual([
        'Alfajor',
        'Torta',
      ]);
      expect(ficha.recetas[1].escalas.map((e) => e.unidadesRinde)).toEqual([
        6, 12,
      ]);
      expect(ficha.restricciones.cambiarUnidad).toContain('lotes');
      expect(ficha.restricciones.registrarMovimiento).toBeNull();
    });

    it('explica qué no se puede si está en una receta activa', async () => {
      recetas.productosQueUsan.mockResolvedValue(['t']);
      productos.listarPorIds.mockResolvedValue([
        { nombre: 'Torta', activo: true },
        { nombre: 'Viejo', activo: false },
      ]);

      const { restricciones } = await servicio.ficha('harina');

      expect(restricciones.cambiarUnidad).toContain('cambiar su unidad');
      expect(restricciones.darDeBaja).toContain('darlo de baja');
      expect(restricciones.registrarMovimiento).toContain('lote');
    });

    it('un insumo dado de baja solo se puede reactivar', async () => {
      insumos.buscarPorId.mockResolvedValue(
        insumo('harina', { activo: false }),
      );

      const { restricciones } = await servicio.ficha('harina');

      expect(restricciones.darDeBaja).toContain('ya está dado de baja');
      expect(restricciones.reactivar).toBeNull();
    });

    it('avisa si no existe', async () => {
      insumos.buscarPorId.mockResolvedValue(null);

      await expect(servicio.ficha('x')).rejects.toMatchObject({
        mensaje: 'No encontramos el insumo.',
      });
    });
  });

  it.each(['darDeBaja', 'reactivar'] as const)(
    '%s avisa si el insumo no existe',
    async (metodo) => {
      await expect(servicio[metodo]('x')).rejects.toMatchObject({
        mensaje: 'No encontramos el insumo.',
      });
    },
  );

  it('sin stock registrado, los umbrales parten de cero', async () => {
    insumos.actualizar = jest.fn();
    lotes.stockPorInsumo.mockResolvedValue(new Map());

    const respuesta = await servicio.configurarUmbrales('harina', {
      stockMinimo: 5,
      stockMaximo: 10,
    });

    expect(respuesta.avisos).toEqual([]);
  });

  it('exige una unidad de medida que exista', async () => {
    await expect(
      servicio.registrar({
        nombre: 'x',
        unidadMedidaId: 'no',
        esPerecedero: true,
      }),
    ).rejects.toMatchObject({ campo: 'unidadMedidaId' });
  });

  it.each([
    [{ stockMaximo: 5 }, 'stockMinimo'],
    [{ stockMinimo: 5 }, 'stockMaximo'],
    [{ stockMinimo: 5, stockMaximo: 5 }, 'stockMinimo'],
  ])('rechaza los umbrales %j', async (umbrales, campo) => {
    await expect(
      servicio.registrar({
        nombre: 'x',
        unidadMedidaId: 'kg',
        esPerecedero: true,
        ...umbrales,
      }),
    ).rejects.toMatchObject({ campo });
  });
});
