import { Logger } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { PreciosService } from '../precios/precios.service';
import type { ProductosService } from '../productos/productos.service';
import type { RecetasService } from '../recetas/recetas.service';
import { ActualizacionPreciosService } from './actualizacion-precios.service';
import type { CostosProductoService } from './costos-producto.service';
import { CubiertasService } from './cubiertas.service';
import { EstadoProductosService } from './estado-productos.service';
import { ImagenesProductoService } from './imagenes-producto.service';

const transaccion = {
  transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
} as unknown as DataSource;

const modalidad = (id: string, precioVenta = 100, activo = true) => ({
  id,
  nombre: id,
  precioVenta,
  activo,
});

const producto = (datos: object = {}) => ({
  id: 'p1',
  nombre: 'Torta',
  activo: true,
  imagenes: [] as string[],
  componentes: [] as object[],
  modalidades: [modalidad('m1')],
  ...datos,
});

const costos = (datos: object = {}) => ({
  costo: { total: 1 },
  presentaciones: [{ id: 'm1', costo: 40 }],
  faltantes: [] as string[],
  ...datos,
});

describe('EstadoProductosService', () => {
  let productos: Record<string, jest.Mock>;
  let recetas: { deProductos: jest.Mock };
  let precios: Record<string, jest.Mock>;
  let calculo: { deProductoGuardado: jest.Mock };
  let pedidos: { contarConProductoEnEstados: jest.Mock };
  let servicio: EstadoProductosService;

  beforeEach(() => {
    productos = {
      bloquear: jest.fn().mockResolvedValue(producto({ activo: false })),
      cargarCompleto: jest.fn().mockResolvedValue(producto({ activo: false })),
      guardarProducto: jest.fn(),
    };
    recetas = { deProductos: jest.fn().mockResolvedValue(new Map()) };
    precios = {
      vigentesDePresentaciones: jest.fn().mockResolvedValue(new Map()),
      registrarPresentacion: jest.fn(),
    };
    calculo = { deProductoGuardado: jest.fn().mockResolvedValue(costos()) };
    pedidos = { contarConProductoEnEstados: jest.fn().mockResolvedValue(0) };
    servicio = new EstadoProductosService(
      transaccion,
      productos as unknown as ProductosService,
      recetas as unknown as RecetasService,
      precios as unknown as PreciosService,
      calculo as unknown as CostosProductoService,
      pedidos as unknown as PedidosService,
    );
  });

  describe('desactivar', () => {
    beforeEach(() => productos.bloquear.mockResolvedValue(producto()));

    it('lo oculta si no está en pedidos en curso', async () => {
      await servicio.desactivar('p1');

      expect(productos.guardarProducto).toHaveBeenCalledWith(
        {},
        { id: 'p1', activo: false },
      );
    });

    it.each([
      [null, 0, 'No encontramos el producto.'],
      [producto({ activo: false }), 0, 'ya está inactivo'],
      [producto(), 1, 'pedidos personalizados en curso'],
    ])('no lo oculta (%#)', async (encontrado, enPedidos, mensaje) => {
      productos.bloquear.mockResolvedValue(encontrado);
      pedidos.contarConProductoEnEstados.mockResolvedValue(enPedidos);

      await expect(servicio.desactivar('p1')).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });
  });

  describe('reactivar', () => {
    it('lo reactiva y registra el costo que cambió', async () => {
      await servicio.reactivar('p1', 'u1');

      expect(productos.guardarProducto).toHaveBeenCalledWith(
        {},
        { id: 'p1', activo: true },
      );
      expect(precios.registrarPresentacion).toHaveBeenCalledTimes(1);
    });

    it('no registra costos iguales, sin dato o de otra presentación', async () => {
      calculo.deProductoGuardado.mockResolvedValue(
        costos({
          presentaciones: [
            { id: 'x', costo: 1 },
            { id: 'm1', costo: null },
            { id: 'm1', costo: 40 },
          ],
        }),
      );
      precios.vigentesDePresentaciones.mockResolvedValue(
        new Map([['m1', { costoTotal: 40 }]]),
      );

      await servicio.reactivar('p1', 'u1');

      expect(precios.registrarPresentacion).not.toHaveBeenCalled();
    });

    it.each([null, producto()])(
      'no lo reactiva si al bloquearlo está %#',
      async (bloqueado) => {
        productos.bloquear.mockResolvedValue(bloqueado);

        await expect(servicio.reactivar('p1', 'u1')).rejects.toMatchObject({
          mensaje: 'El producto ya está activo.',
        });
      },
    );

    it('avisa si no existe', async () => {
      productos.cargarCompleto.mockResolvedValue(null);

      await expect(servicio.reactivar('p1', 'u1')).rejects.toMatchObject({
        mensaje: 'No encontramos el producto.',
      });
    });

    it('no lo reactiva si usa algo inactivo', async () => {
      productos.cargarCompleto.mockResolvedValue(
        producto({
          activo: false,
          componentes: [
            { componente: { nombre: 'Muffin', activo: false } },
            { componente: { nombre: 'Alfajor', activo: true } },
          ],
        }),
      );
      const detalle = (nombre: string, activo: boolean) => ({
        insumo: { nombre, activo },
      });
      recetas.deProductos.mockResolvedValue(
        new Map([
          [
            'p1',
            {
              escalas: [
                {
                  detalles: [detalle('Cacao', false), detalle('Sal', true)],
                },
                { detalles: [detalle('Cacao', false)] },
              ],
            },
          ],
        ]),
      );

      await expect(servicio.reactivar('p1', 'u1')).rejects.toMatchObject({
        mensaje: expect.stringContaining('Usa Muffin, Cacao, que ya no'),
      });
    });

    it.each([
      [costos({ faltantes: ['Sin precio.'] })],
      [costos({ costo: null })],
    ])('no lo reactiva sin costo (%#)', async (resultado) => {
      calculo.deProductoGuardado.mockResolvedValue(resultado);

      await expect(servicio.reactivar('p1', 'u1')).rejects.toMatchObject({
        mensaje: expect.stringContaining('No se puede calcular su costo'),
      });
    });

    it('un producto activo no se puede reactivar', async () => {
      await expect(
        servicio.motivoParaNoReactivar(producto() as never, costos() as never),
      ).resolves.toBe('El producto ya está activo.');
    });
  });
});

describe('ActualizacionPreciosService', () => {
  let productos: Record<string, jest.Mock>;
  let precios: { registrarPresentacion: jest.Mock };
  let calculo: { deProductoGuardado: jest.Mock };
  let servicio: ActualizacionPreciosService;

  beforeEach(() => {
    productos = {
      buscarCategoria: jest.fn().mockResolvedValue({ id: 'c' }),
      buscarParaGestion: jest
        .fn()
        .mockResolvedValue({ filas: [{ id: 'ausente' }, { id: 'p1' }] }),
      cargarCompleto: jest.fn().mockImplementation((id: string) =>
        Promise.resolve(
          id === 'ausente'
            ? null
            : producto({
                modalidades: [
                  modalidad('m1'),
                  modalidad('m2', 0.4),
                  modalidad('m3', 100),
                  modalidad('vieja', 100, false),
                ],
              }),
        ),
      ),
      guardarPresentacion: jest.fn(),
    };
    precios = { registrarPresentacion: jest.fn() };
    calculo = {
      deProductoGuardado: jest.fn().mockResolvedValue({
        presentaciones: [
          { id: 'm1', costo: 200 },
          { id: 'm3', costo: 0 },
        ],
      }),
    };
    servicio = new ActualizacionPreciosService(
      transaccion,
      productos as unknown as ProductosService,
      calculo as unknown as CostosProductoService,
      precios as unknown as PreciosService,
      {
        obtener: jest.fn().mockResolvedValue({ redondeoPrecios: 0 }),
      } as unknown as ConfiguracionService,
    );
  });

  it('muestra los precios nuevos sin guardar', async () => {
    const vista = await servicio.vistaPrevia({
      porcentaje: 10,
      categoriaId: 'c',
    });

    expect(vista.precios).toEqual([
      expect.objectContaining({
        precioNuevo: 110,
        margenResultante: -45,
        debajoDelCosto: true,
      }),
      expect.objectContaining({ costo: null, margenResultante: null }),
      expect.objectContaining({ costo: 0, margenResultante: null }),
    ]);
    expect(productos.guardarPresentacion).not.toHaveBeenCalled();
  });

  it('al confirmar guarda solo los que cambian', async () => {
    productos.cargarCompleto.mockResolvedValue(
      producto({ modalidades: [modalidad('m1'), modalidad('m2', 0.01)] }),
    );
    productos.buscarParaGestion.mockResolvedValue({ filas: [{ id: 'p1' }] });

    await servicio.confirmar({ porcentaje: 10 }, 'u1');

    expect(precios.registrarPresentacion).toHaveBeenCalledTimes(1);
  });

  it('rechaza una categoría inexistente', async () => {
    productos.buscarCategoria.mockResolvedValue(null);

    await expect(
      servicio.vistaPrevia({ porcentaje: 1, categoriaId: 'x' }),
    ).rejects.toMatchObject({ campo: 'categoriaId' });
  });

  it('avisa si no hay productos', async () => {
    productos.buscarParaGestion.mockResolvedValue({ filas: [] });

    await expect(servicio.vistaPrevia({ porcentaje: 1 })).rejects.toMatchObject(
      {
        mensaje: 'No hay productos para actualizar.',
      },
    );
  });

  it('no deja productos sin precio', async () => {
    await expect(
      servicio.vistaPrevia({ porcentaje: -100 }),
    ).rejects.toMatchObject({
      mensaje: expect.stringContaining('quedarían sin precio: Torta (m1)'),
    });
  });
});

describe('CubiertasService', () => {
  let productos: Record<string, jest.Mock>;
  let precios: { registrarPresentacion: jest.Mock };
  let servicio: CubiertasService;

  beforeEach(() => {
    productos = {
      buscarPresentacionPorNombre: jest
        .fn()
        .mockResolvedValue({ id: 'm', precioVenta: 1000 }),
      guardarPresentacion: jest.fn(),
    };
    precios = { registrarPresentacion: jest.fn() };
    servicio = new CubiertasService(
      transaccion,
      productos as unknown as ProductosService,
      precios as unknown as PreciosService,
    );
  });

  it('lista el precio por kilo de cada cubierta', async () => {
    productos.buscarPresentacionPorNombre.mockResolvedValueOnce(null);

    const lista = await servicio.listar();

    expect(lista.map((c) => c.precioPorKilo)).toEqual([null, 1000]);
  });

  it.each([
    [1200, 1],
    [1000, 0],
  ])('a %i registra %i cambios', async (precio, cambios) => {
    await servicio.cambiarPrecio('Crema', precio, 'u1');

    expect(precios.registrarPresentacion).toHaveBeenCalledTimes(cambios);
  });

  it('avisa si la cubierta no está en el catálogo', async () => {
    productos.buscarPresentacionPorNombre.mockResolvedValue(null);

    await expect(
      servicio.cambiarPrecio('Crema', 1, 'u1'),
    ).rejects.toMatchObject({
      mensaje: expect.stringContaining('de crema no está cargada'),
    });
  });
});

describe('ImagenesProductoService', () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  let productos: Record<string, jest.Mock>;
  let almacenamiento: Record<string, jest.Mock>;
  let aviso: jest.SpyInstance;
  let servicio: ImagenesProductoService;

  beforeEach(() => {
    aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    productos = {
      cargarCompleto: jest.fn().mockResolvedValue(producto()),
      bloquear: jest.fn().mockResolvedValue(producto({ imagenes: ['a'] })),
      guardarProducto: jest.fn(),
    };
    almacenamiento = {
      guardar: jest.fn(),
      urlFirmada: jest.fn().mockResolvedValue('https://x.test/a'),
      eliminar: jest.fn().mockResolvedValue(undefined),
    };
    servicio = new ImagenesProductoService(
      transaccion,
      productos as unknown as ProductosService,
      almacenamiento as unknown as AlmacenamientoService,
    );
  });

  afterEach(() => aviso.mockRestore());

  it('muestra las del sitio, firma las subidas y omite las que fallan', async () => {
    almacenamiento.urlFirmada
      .mockResolvedValueOnce('https://x.test/a')
      .mockRejectedValueOnce(new Error('no está'));

    await expect(
      servicio.paraMostrar(['/fija.jpg', 'a', 'b']),
    ).resolves.toEqual([
      { ruta: '/fija.jpg', url: '/fija.jpg' },
      { ruta: 'a', url: 'https://x.test/a' },
    ]);
    expect(aviso).toHaveBeenCalled();
  });

  const agregar = (archivo: object | undefined) =>
    servicio.agregar('p1', archivo as never);
  const png = { buffer: PNG, size: PNG.length };

  it.each([producto({ imagenes: ['a'] }), null])(
    'guarda la imagen y la suma a las que haya (%#)',
    async (bloqueado) => {
      productos.bloquear.mockResolvedValue(bloqueado);

      await agregar(png);

      const { imagenes } = productos.guardarProducto.mock.calls[0][1];
      expect(imagenes.at(-1)).toMatch(/^productos\/p1\/.+\.png$/);
      expect(imagenes).toHaveLength(bloqueado ? 2 : 1);
    },
  );

  it.each([
    [undefined, 'Elegí una imagen'],
    [{ size: 0 }, 'Elegí una imagen'],
    [{ size: 6 * 1024 * 1024 }, 'supera los 5 MB'],
    [{ size: 3, buffer: Buffer.from('abc') }, 'JPG, PNG o WebP'],
  ])('rechaza el archivo %j', async (archivo, mensaje) => {
    await expect(agregar(archivo)).rejects.toMatchObject({
      campo: 'imagen',
      mensaje: expect.stringContaining(mensaje),
    });
  });

  it.each([
    [null, 'No encontramos el producto.'],
    [producto({ imagenes: ['1', '2', '3', '4', '5'] }), 'ya tiene 5'],
  ])('no agrega la imagen (%#)', async (encontrado, mensaje) => {
    productos.cargarCompleto.mockResolvedValue(encontrado);

    await expect(agregar(png)).rejects.toMatchObject({
      mensaje: expect.stringContaining(mensaje),
    });
  });

  describe('quitar', () => {
    it('la saca del producto y del almacenamiento', async () => {
      await servicio.quitar('p1', 'a');

      expect(productos.guardarProducto).toHaveBeenCalledWith(
        {},
        { id: 'p1', imagenes: [] },
      );
      expect(almacenamiento.eliminar).toHaveBeenCalledWith(['a']);
    });

    it('las del sitio no se borran del almacenamiento', async () => {
      productos.bloquear.mockResolvedValue(
        producto({ imagenes: ['/fija.jpg'] }),
      );

      await servicio.quitar('p1', '/fija.jpg');

      expect(almacenamiento.eliminar).not.toHaveBeenCalled();
    });

    it('si el borrado falla, solo lo registra', async () => {
      almacenamiento.eliminar.mockRejectedValue(new Error('caído'));

      await servicio.quitar('p1', 'a');

      expect(aviso).toHaveBeenCalled();
    });

    it.each([
      [null, 'No encontramos el producto.'],
      [producto(), 'no es de este producto'],
    ])('rechaza (%#)', async (bloqueado, mensaje) => {
      productos.bloquear.mockResolvedValue(bloqueado);

      await expect(servicio.quitar('p1', 'a')).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });
  });
});
