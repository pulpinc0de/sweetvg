import type { DataSource } from 'typeorm';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { AvisosDePrecioInsumo } from '../insumos/avisos-precio-insumo';
import type { InsumosService } from '../insumos/insumos.service';
import type { LotesService } from '../insumos/lotes.service';
import { MotivoPrecioProducto } from '../precios/entities/historial-precio-producto.entity';
import type { PreciosService } from '../precios/precios.service';
import { TipoProducto } from '../productos/entities/producto.entity';
import type { ProductosService } from '../productos/productos.service';
import type { RecetasService } from '../recetas/recetas.service';
import type { CostosProductoService } from './costos-producto.service';
import type { DefinicionProductoDto } from './dto/definicion-producto.dto';
import type { EstadoProductosService } from './estado-productos.service';
import { GestionProductosService } from './gestion-productos.service';
import type { ImagenesProductoService } from './imagenes-producto.service';

const linea = { insumoId: 'harina', cantidad: 1, unidadMedidaId: 'kg' };

const definicion = (datos: object = {}) =>
  ({
    nombre: 'Medialuna',
    categoriaId: 'cat',
    tipoProducto: TipoProducto.Elaborado,
    vendeEnVidriera: true,
    vendeEnMesaDulce: false,
    unidadBase: 'unidad',
    porcentajeGastosIndirectos: 10,
    porcentajeMargen: 50,
    presentaciones: [{ nombre: 'Unidad', unidadesBase: 1, precioVenta: 100 }],
    escalas: [
      {
        unidadesRinde: 10,
        tiempoElaboracionHoras: 1,
        esReferencia: true,
        insumos: [linea],
      },
    ],
    ...datos,
  }) as unknown as DefinicionProductoDto;

const caja = (datos: object = {}) =>
  definicion({
    tipoProducto: TipoProducto.Compuesto,
    escalas: undefined,
    componentes: [{ productoId: 'otro', cantidad: 2 }],
    ...datos,
  });

const modalidad = (id: string, datos: object = {}) => ({
  id,
  nombre: 'Unidad',
  unidadesBase: 1,
  precioVenta: 100,
  activo: true,
  ...datos,
});

const producto = (datos: object = {}) => ({
  id: 'p1',
  nombre: 'Medialuna',
  descripcion: null,
  imagenes: [] as string[],
  unidadBase: 'unidad',
  escalaMaximaMesaDulce: 60,
  porcentajeGastosIndirectos: 10,
  porcentajeMargen: 50,
  tipoProducto: TipoProducto.Elaborado as TipoProducto,
  vendeEnVidriera: true,
  vendeEnMesaDulce: false,
  activo: true,
  categoria: { id: 'cat', nombre: 'Panificados' },
  componentes: [] as object[],
  modalidades: [modalidad('m1')] as ReturnType<typeof modalidad>[] | undefined,
  ...datos,
});

const detalle = {
  insumo: { id: 'harina', nombre: 'Harina', activo: true },
  cantidadRequerida: 1,
  unidadMedida: { id: 'kg', sigla: 'kg' },
};
const receta = {
  descripcionElaboracion: 'Amasar',
  escalas: [
    {
      unidadesRinde: 10,
      tiempoElaboracionHoras: 1,
      esReferencia: true,
      detalles: [detalle],
    },
  ],
};

const costos = (datos: object = {}) => ({
  costo: { total: 1 },
  presentaciones: [{ id: 'm1', costo: 40 }],
  faltantes: [] as string[],
  advertencias: [] as string[],
  ...datos,
});

describe('GestionProductosService', () => {
  let productos: Record<string, jest.Mock>;
  let recetas: Record<string, jest.Mock>;
  let precios: Record<string, jest.Mock>;
  let calculo: { calcular: jest.Mock; deProductoGuardado: jest.Mock };
  let avisos: { suscribir: jest.Mock };
  let estado: Record<string, jest.Mock>;
  let servicio: GestionProductosService;

  beforeEach(() => {
    productos = {
      listarCategorias: jest
        .fn()
        .mockResolvedValue([{ id: 'cat', nombre: 'Tortas', extra: 1 }]),
      listarElaboradosActivos: jest
        .fn()
        .mockResolvedValue([
          { id: 'p2', nombre: 'Muffin', unidadBase: 'u', extra: 1 },
        ]),
      buscarCategoria: jest.fn().mockResolvedValue({ id: 'cat' }),
      buscarPorNombre: jest.fn().mockResolvedValue(null),
      listarPorIds: jest
        .fn()
        .mockResolvedValue([{ id: 'otro', nombre: 'Muffin', activo: true }]),
      guardarProducto: jest.fn().mockResolvedValue({ id: 'p1' }),
      guardarPresentacion: jest.fn((_m: unknown, d: { id?: string }) =>
        Promise.resolve({ id: d.id ?? 'nueva', ...d }),
      ),
      reemplazarComponentes: jest.fn(),
      cargarCompleto: jest.fn().mockResolvedValue(producto()),
      bloquear: jest.fn().mockResolvedValue(producto()),
      buscarParaGestion: jest
        .fn()
        .mockResolvedValue({ filas: [producto()], total: 1 }),
      compuestosQueIncluyen: jest.fn().mockResolvedValue([]),
    };
    recetas = {
      deProductos: jest.fn().mockResolvedValue(new Map([['p1', receta]])),
      guardar: jest.fn(),
      borrar: jest.fn(),
      productosCuyoCostoUsa: jest.fn().mockResolvedValue(['p1']),
    };
    precios = {
      vigentesDePresentaciones: jest.fn().mockResolvedValue(new Map()),
      registrarPresentacion: jest.fn(),
    };
    calculo = {
      calcular: jest.fn().mockResolvedValue(costos()),
      deProductoGuardado: jest.fn().mockResolvedValue(costos()),
    };
    avisos = { suscribir: jest.fn() };
    estado = {
      motivoParaNoDesactivar: jest.fn().mockResolvedValue(null),
      motivoParaNoReactivar: jest.fn().mockResolvedValue('No se puede'),
    };
    servicio = new GestionProductosService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      productos as unknown as ProductosService,
      recetas as unknown as RecetasService,
      {
        buscar: jest.fn().mockResolvedValue({
          filas: [
            {
              id: 'harina',
              nombre: 'Harina',
              unidadMedida: { id: 'kg', sigla: 'kg' },
            },
            { id: 'sal', nombre: 'Sal', unidadMedida: { id: 'x', sigla: 'u' } },
          ],
        }),
        listarUnidades: jest
          .fn()
          .mockResolvedValue([{ id: 'kg', sigla: 'kg' }]),
        listarPorIds: jest.fn().mockResolvedValue([
          {
            id: 'harina',
            nombre: 'Harina',
            activo: true,
            unidadMedida: { sigla: 'kg' },
          },
        ]),
      } as unknown as InsumosService,
      {
        precioVigentePorInsumo: jest
          .fn()
          .mockResolvedValue(new Map([['harina', 900]])),
      } as unknown as LotesService,
      precios as unknown as PreciosService,
      calculo as unknown as CostosProductoService,
      {
        obtener: jest.fn().mockResolvedValue({ costoManoObraHora: 500 }),
      } as unknown as ConfiguracionService,
      avisos as unknown as AvisosDePrecioInsumo,
      estado as unknown as EstadoProductosService,
      {
        paraMostrar: jest.fn().mockResolvedValue([]),
      } as unknown as ImagenesProductoService,
    );
  });

  const registrados = () =>
    precios.registrarPresentacion.mock.calls.map(([, datos]) => datos);

  it('ofrece categorías, insumos y productos para armar uno', async () => {
    const opciones = await servicio.opciones();

    expect(opciones.insumos[0]).toMatchObject({
      precioVigente: 900,
      unidadesPermitidas: [{ id: 'kg', sigla: 'kg' }],
    });
    expect(opciones.insumos[1]).toMatchObject({
      precioVigente: null,
      unidadesPermitidas: [],
    });
    expect(opciones.productosParaComponer).toEqual([
      { id: 'p2', nombre: 'Muffin', unidadBase: 'u' },
    ]);
  });

  describe('calcular desde el formulario', () => {
    it('toma la referencia y descarta unidades desconocidas', async () => {
      await servicio.calcular(
        definicion({
          escalas: [
            {
              unidadesRinde: 10,
              tiempoElaboracionHoras: 1,
              esReferencia: true,
              insumos: [linea, { ...linea, unidadMedidaId: 'no' }],
            },
          ],
          presentaciones: [{ nombre: 'Unidad', unidadesBase: 1 }],
        }),
      );

      const pedido = calculo.calcular.mock.calls[0][0];
      expect(pedido.referencia.insumos).toHaveLength(1);
      expect(pedido.presentaciones[0]).toMatchObject({
        id: null,
        precioVenta: null,
      });
    });

    it.each([
      [definicion({ escalas: undefined })],
      [caja({ componentes: undefined })],
    ])('tolera listas ausentes (%#)', async (datos) => {
      await servicio.calcular(datos);

      expect(calculo.calcular.mock.calls[0][0]).toMatchObject({
        referencia: null,
        componentes: [],
        insumosAdicionales: [],
      });
    });
  });

  describe('registrar', () => {
    it('guarda el producto, su receta y el precio inicial', async () => {
      await servicio.registrar(definicion({ descripcion: ' rica ' }), 'u1');

      expect(productos.guardarProducto.mock.calls[0][1]).toMatchObject({
        descripcion: 'rica',
        escalaMaximaMesaDulce: 60,
        activo: true,
      });
      expect(recetas.guardar).toHaveBeenCalled();
      expect(registrados()[0]).toMatchObject({
        motivo: MotivoPrecioProducto.Alta,
        costoTotal: 40,
      });
    });

    it('una caja con adicionales lleva una receta de una escala', async () => {
      await servicio.registrar(
        caja({ insumosAdicionales: [linea], descripcionElaboracion: 'x' }),
        'u1',
      );

      expect(recetas.guardar.mock.calls[0][3]).toEqual([
        expect.objectContaining({ unidadesRinde: 1 }),
      ]);
    });

    it.each([[caja()], [caja({ insumosAdicionales: [] })]])(
      'una caja sin adicionales no lleva receta (%#)',
      async (datos) => {
        await servicio.registrar(datos, 'u1');

        expect(recetas.borrar).toHaveBeenCalled();
      },
    );

    it('junta los errores del formulario', async () => {
      productos.buscarCategoria.mockResolvedValue(null);

      await expect(
        servicio.registrar(
          definicion({
            presentaciones: [
              { id: 'ajena', nombre: 'U', unidadesBase: 1, precioVenta: 1 },
            ],
          }),
          'u1',
        ),
      ).rejects.toMatchObject({
        message: expect.any(String),
      });
      expect(productos.guardarProducto).not.toHaveBeenCalled();
    });

    it('no repite el nombre', async () => {
      productos.buscarPorNombre.mockResolvedValue({ id: 'otro' });

      await expect(
        servicio.registrar(definicion(), 'u1'),
      ).rejects.toMatchObject({ campo: 'nombre' });
    });

    it.each([
      [costos({ faltantes: ['Sin precio.'] })],
      [costos({ costo: null })],
    ])('no guarda si no se puede costear (%#)', async (resultado) => {
      calculo.calcular.mockResolvedValue(resultado);

      await expect(
        servicio.registrar(definicion(), 'u1'),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('No se puede calcular'),
      });
    });
  });

  describe('modificar', () => {
    const cambios = (precioVenta: number) =>
      definicion({
        presentaciones: [
          { id: 'm1', nombre: 'Unidad', unidadesBase: 1, precioVenta },
        ],
      });

    beforeEach(() => {
      productos.cargarCompleto.mockResolvedValue(
        producto({
          modalidades: [
            modalidad('m1'),
            modalidad('m2'),
            modalidad('m3', { activo: false }),
          ],
        }),
      );
      precios.vigentesDePresentaciones.mockResolvedValue(
        new Map([['m1', { costoTotal: 40, precioVenta: 100 }]]),
      );
    });

    it('desactiva las presentaciones que se quitaron', async () => {
      await servicio.modificar('p1', cambios(100), 'u1');

      expect(productos.guardarPresentacion).toHaveBeenCalledWith(
        {},
        { id: 'm2', activo: false },
      );
      expect(registrados()).toEqual([]);
    });

    it('registra el cambio de precio', async () => {
      await servicio.modificar('p1', cambios(120), 'u1');

      expect(registrados()[0]).toMatchObject({
        motivo: MotivoPrecioProducto.AjustePrecio,
        precioVenta: 120,
      });
    });

    it.each(['cargarCompleto', 'bloquear'])(
      'avisa si %s no lo encuentra',
      async (metodo) => {
        productos[metodo].mockResolvedValue(null);

        await expect(
          servicio.modificar('p1', cambios(100), 'u1'),
        ).rejects.toMatchObject({ mensaje: 'No encontramos el producto.' });
      },
    );
  });

  it.each([
    [{}, undefined, 1],
    [{ estado: 'Activo' as const, pagina: 2, limite: 5 }, true, 2],
    [{ estado: 'Inactivo' as const }, false, 1],
  ])('busca con %j', async (filtros, activo, pagina) => {
    productos.buscarParaGestion.mockResolvedValue({
      filas: [producto({ modalidades: undefined })],
      total: 1,
    });

    const respuesta = await servicio.buscar(filtros);

    expect(productos.buscarParaGestion).toHaveBeenCalledWith(
      expect.objectContaining({ activo, pagina }),
    );
    expect(respuesta.items[0].presentaciones).toEqual([]);
  });

  describe('ficha', () => {
    it('muestra la receta de un elaborado', async () => {
      const ficha = await servicio.ficha('p1');

      expect(ficha.descripcionElaboracion).toBe('Amasar');
      expect(ficha.escalas[0].insumos[0]).toMatchObject({ cantidad: 1 });
      expect(ficha.insumosAdicionales).toEqual([]);
      expect(ficha.restricciones.reactivar).toBe('El producto ya está activo.');
      expect(ficha.restricciones.agregarImagen).toBeNull();
    });

    it('muestra componentes y adicionales de una caja', async () => {
      productos.cargarCompleto.mockResolvedValue(
        producto({
          tipoProducto: TipoProducto.Compuesto,
          activo: false,
          imagenes: ['1', '2', '3', '4', '5'],
          componentes: [
            {
              cantidad: 2,
              componente: {
                id: 'c',
                nombre: 'Muffin',
                activo: true,
                unidadBase: 'u',
              },
            },
          ],
        }),
      );

      const ficha = await servicio.ficha('p1');

      expect(ficha.escalas).toEqual([]);
      expect(ficha.componentes).toHaveLength(1);
      expect(ficha.insumosAdicionales).toHaveLength(1);
      expect(ficha.restricciones.reactivar).toBe('No se puede');
      expect(ficha.restricciones.agregarImagen).toContain('5 imágenes');
    });

    it.each([TipoProducto.Elaborado, TipoProducto.Compuesto])(
      'sin receta queda vacía (%s)',
      async (tipoProducto) => {
        productos.cargarCompleto.mockResolvedValue(producto({ tipoProducto }));
        recetas.deProductos.mockResolvedValue(new Map());

        const ficha = await servicio.ficha('p1');

        expect(ficha.escalas).toEqual([]);
        expect(ficha.insumosAdicionales).toEqual([]);
        expect(ficha.descripcionElaboracion).toBeNull();
      },
    );

    it('avisa si no existe', async () => {
      productos.cargarCompleto.mockResolvedValue(null);

      await expect(servicio.ficha('x')).rejects.toMatchObject({
        mensaje: 'No encontramos el producto.',
      });
    });
  });

  describe('cambio de costo de un insumo', () => {
    it('se suscribe a los avisos de precio', async () => {
      recetas.productosCuyoCostoUsa.mockResolvedValue([]);
      servicio.onModuleInit();

      await avisos.suscribir.mock.calls[0][0]('harina');

      expect(recetas.productosCuyoCostoUsa).toHaveBeenCalledWith('harina');
    });

    it('registra el costo nuevo, también en las cajas que lo llevan', async () => {
      productos.compuestosQueIncluyen
        .mockResolvedValueOnce(['caja', 'p1'])
        .mockResolvedValueOnce([]);
      productos.cargarCompleto.mockImplementation((id: string) =>
        Promise.resolve(producto({ id })),
      );

      await servicio.registrarCambioDeCosto('harina');

      expect(registrados()).toHaveLength(2);
      expect(registrados()[0].motivo).toBe(
        MotivoPrecioProducto.CambioCostoInsumos,
      );
    });

    it('deja de buscar cajas después de cinco niveles', async () => {
      let n = 0;
      productos.compuestosQueIncluyen.mockImplementation(() =>
        Promise.resolve([`caja${n++}`]),
      );
      productos.cargarCompleto.mockResolvedValue(null);

      await servicio.registrarCambioDeCosto('harina');

      expect(productos.compuestosQueIncluyen).toHaveBeenCalledTimes(5);
    });

    it.each([
      ['inactivo', producto({ activo: false }), costos()],
      ['sin costo', producto(), costos({ costo: null })],
      [
        'con presentaciones desconocidas o sin costo',
        producto(),
        costos({
          presentaciones: [
            { id: 'x', costo: 1 },
            { id: 'm1', costo: null },
          ],
        }),
      ],
    ])('no registra un producto %s', async (_caso, encontrado, resultado) => {
      productos.cargarCompleto.mockResolvedValue(encontrado);
      calculo.deProductoGuardado.mockResolvedValue(resultado);

      await servicio.registrarCambioDeCosto('harina');

      expect(registrados()).toEqual([]);
    });

    it('no registra si el costo no cambió', async () => {
      precios.vigentesDePresentaciones.mockResolvedValue(
        new Map([['m1', { costoTotal: 40 }]]),
      );

      await servicio.registrarCambioDeCosto('harina');

      expect(registrados()).toEqual([]);
    });
  });

  describe('costos iniciales', () => {
    const desde = new Date('2026-01-01');

    it('carga solo las presentaciones sin historial', async () => {
      productos.buscarParaGestion.mockResolvedValue({
        filas: [{ id: 'ausente' }, { id: 'p1' }],
      });
      productos.cargarCompleto
        .mockResolvedValueOnce(null)
        .mockResolvedValue(
          producto({ modalidades: [modalidad('m1'), modalidad('m9')] }),
        );

      await expect(servicio.registrarCostosIniciales(desde)).resolves.toBe(2);

      expect(registrados().map((r) => r.costoTotal)).toEqual([40, null]);
    });

    it('si ya tienen historial, no calcula nada', async () => {
      precios.vigentesDePresentaciones.mockResolvedValue(new Map([['m1', {}]]));

      await expect(servicio.registrarCostosIniciales(desde)).resolves.toBe(0);
      expect(calculo.deProductoGuardado).not.toHaveBeenCalled();
    });
  });
});
