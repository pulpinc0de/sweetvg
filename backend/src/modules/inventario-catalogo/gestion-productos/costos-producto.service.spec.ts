import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { InsumosService } from '../insumos/insumos.service';
import type { LotesService } from '../insumos/lotes.service';
import type { Producto } from '../productos/entities/producto.entity';
import { TipoProducto } from '../productos/entities/producto.entity';
import type { ProductosService } from '../productos/productos.service';
import type { RecetasService } from '../recetas/recetas.service';
import {
  aCostear,
  CostosProductoService,
  type ProductoACostear,
} from './costos-producto.service';

const detalle = (insumoId: string, sigla = 'kg') => ({
  insumo: { id: insumoId },
  cantidadRequerida: 1,
  unidadMedida: { sigla },
});

const receta = (insumoId = 'harina') => ({
  escalas: [
    {
      unidadesRinde: 10,
      tiempoElaboracionHoras: 1,
      esReferencia: true,
      detalles: [detalle(insumoId)],
    },
  ],
});

const producto = (datos: object = {}) =>
  ({
    id: 'p',
    nombre: 'Medialuna',
    tipoProducto: TipoProducto.Elaborado,
    porcentajeGastosIndirectos: 0,
    porcentajeMargen: 50,
    componentes: [],
    modalidades: [
      {
        id: 'm',
        nombre: 'Unidad',
        unidadesBase: 1,
        precioVenta: 100,
        activo: true,
      },
      { id: 'vieja', activo: false },
    ],
    ...datos,
  }) as unknown as Producto;

const caja = (componentes: object[], datos: object = {}) =>
  ({
    ...aCostear(
      producto({ tipoProducto: TipoProducto.Compuesto, componentes }),
      null,
    ),
    ...datos,
  }) as ProductoACostear;

const contiene = (id: string) => ({ componente: { id }, cantidad: 2 });

describe('CostosProductoService', () => {
  let productos: { cargarCompleto: jest.Mock };
  let recetas: { deProductos: jest.Mock };
  let servicio: CostosProductoService;

  beforeEach(() => {
    productos = { cargarCompleto: jest.fn().mockResolvedValue(producto()) };
    recetas = {
      deProductos: jest.fn().mockResolvedValue(new Map([['p', receta()]])),
    };
    servicio = new CostosProductoService(
      {
        listarPorIds: jest.fn().mockResolvedValue([
          { id: 'harina', nombre: 'Harina', unidadMedida: { sigla: 'kg' } },
          { id: 'huevo', nombre: 'Huevo', unidadMedida: { sigla: 'u' } },
        ]),
      } as unknown as InsumosService,
      {
        precioVigentePorInsumo: jest
          .fn()
          .mockResolvedValue(new Map([['harina', 1000]])),
      } as unknown as LotesService,
      productos as unknown as ProductosService,
      recetas as unknown as RecetasService,
      {
        obtener: jest.fn().mockResolvedValue({ costoManoObraHora: 500 }),
      } as unknown as ConfiguracionService,
    );
  });

  it('costea un elaborado con su receta de referencia', async () => {
    const costos = await servicio.deProductoGuardado(producto());

    expect(costos.costo?.porUnidadBase).toBe(150);
    expect(costos.presentaciones).toEqual([
      expect.objectContaining({ costo: 150, precioBase: 225 }),
    ]);
    expect(costos.advertencias[0]).toContain('por debajo del costo');
  });

  it('sin escala de referencia avisa y no calcula', async () => {
    recetas.deProductos.mockResolvedValue(new Map());

    const costos = await servicio.deProductoGuardado(producto());

    expect(costos.costo).toBeNull();
    expect(costos.faltantes).toEqual([
      'Falta la escala de referencia de la receta.',
    ]);
    expect(costos.presentaciones[0]).toMatchObject({
      costo: null,
      precioBase: null,
      margenReal: null,
      debajoDelCosto: false,
    });
  });

  it.each([
    ['sin precio de compra', 'huevo', 'u', 1],
    ['que ya no existe', 'otro', 'kg', 0],
    ['en una unidad incompatible', 'harina', 'l', 0],
  ])('un insumo %s no se suma', async (_caso, id, sigla, faltantes) => {
    const costos = await servicio.calcular({
      ...aCostear(producto(), receta() as never),
      referencia: {
        unidadesRinde: 1,
        horas: 0,
        insumos: [{ insumoId: id, cantidad: 1, sigla }],
      },
    });

    expect(costos.faltantes).toHaveLength(faltantes);
    expect(costos.costo?.ingredientes ?? 0).toBe(0);
  });

  it('una caja suma lo que cuestan sus productos y sus adicionales', async () => {
    const costos = await servicio.calcular(
      caja([contiene('p')], {
        insumosAdicionales: [
          { insumoId: 'harina', cantidad: 1, sigla: 'kg' },
          { insumoId: 'otro', cantidad: 1, sigla: 'kg' },
        ],
      }),
    );

    expect(costos.costo).toMatchObject({
      componentes: 300,
      ingredientes: 1000,
    });
  });

  it.each([
    [
      'que ya no existe',
      () => productos.cargarCompleto.mockResolvedValue(null),
      'ya no existe',
    ],
    [
      'sin receta',
      () => recetas.deProductos.mockResolvedValue(new Map()),
      'Falta la escala de referencia',
    ],
    [
      'que se contiene a sí mismo',
      () =>
        productos.cargarCompleto.mockResolvedValue(
          producto({
            tipoProducto: TipoProducto.Compuesto,
            componentes: [contiene('p')],
          }),
        ),
      'círculo',
    ],
  ])('una caja con un producto %s lo explica', async (_c, preparar, texto) => {
    preparar();

    const costos = await servicio.calcular(caja([contiene('p')]));

    expect(costos.costo).toBeNull();
    expect(costos.faltantes[0]).toContain(texto);
  });

  it('para costear tolera un producto sin relaciones cargadas', () => {
    const suelto = aCostear(
      producto({ componentes: undefined, modalidades: undefined }),
      null,
    );
    const sinDetalles = aCostear(
      producto({ tipoProducto: TipoProducto.Compuesto }),
      { escalas: [] } as never,
    );

    expect(suelto).toMatchObject({
      referencia: null,
      componentes: [],
      presentaciones: [],
    });
    expect(sinDetalles.insumosAdicionales).toEqual([]);
  });
});
