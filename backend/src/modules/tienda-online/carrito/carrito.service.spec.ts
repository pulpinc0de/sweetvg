import type { DataSource, EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import type { ClientesService } from '../../clientes/clientes.service';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import { CarritoController } from './carrito.controller';
import { CarritoService } from './carrito.service';
import { CarritoOnline } from './entities/carrito-online.entity';
import type { ItemCarrito } from './entities/item-carrito.entity';

const producto = (datos: object = {}) => ({
  id: 'p1',
  nombre: 'Chocotorta',
  imagenes: ['/chocotorta.jpg'],
  activo: true,
  vendeEnVidriera: true,
  categoria: { id: 'cat1' },
  ...datos,
});

const presentacion = (datos: object = {}) => ({
  id: 'm1',
  nombre: 'Porción',
  activo: true,
  unidadesBase: 1,
  precioVenta: 100,
  producto: producto(),
  ...datos,
});

const item = (datos: object = {}) => ({
  id: 'i1',
  cantidad: 2,
  precioUnitarioVigente: 100,
  producto: producto(),
  modalidad: presentacion(),
  ...datos,
});

describe('CarritoService', () => {
  let carritos: { findOne: jest.Mock };
  let items: Record<string, jest.Mock | object>;
  let repoItems: Record<string, jest.Mock>;
  let repoCarritos: Record<string, jest.Mock>;
  let usuarios: { buscarPorId: jest.Mock };
  let clientes: { buscarPorPersonaId: jest.Mock };
  let productos: Record<string, jest.Mock>;
  let stock: { unidadesDisponibles: jest.Mock };
  let carritoBloqueado: object | null;
  let manager: EntityManager;
  let servicio: CarritoService;

  const filas = () => items.find as jest.Mock;

  beforeEach(() => {
    carritoBloqueado = { id: 'car1' };
    carritos = { findOne: jest.fn().mockResolvedValue({ id: 'car1' }) };
    repoItems = {
      findOne: jest.fn().mockResolvedValue(null),
      find: jest.fn().mockResolvedValue([]),
      create: jest.fn((d: object) => d),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };
    repoCarritos = {
      update: jest.fn(),
      createQueryBuilder: jest.fn(
        () => consultaSimulada({ getOne: carritoBloqueado }).builder,
      ),
    };
    manager = {
      getRepository: (entidad: unknown) =>
        entidad === CarritoOnline ? repoCarritos : repoItems,
    } as unknown as EntityManager;
    const transaccion = {
      transaction: (trabajo: (m: EntityManager) => unknown) => trabajo(manager),
    };
    items = {
      find: jest.fn().mockResolvedValue([item()]),
      manager: transaccion,
    };
    usuarios = {
      buscarPorId: jest
        .fn()
        .mockResolvedValue({ persona: { id: 'per', email: 'a@x.test' } }),
    };
    clientes = {
      buscarPorPersonaId: jest
        .fn()
        .mockResolvedValue({ id: 'c1', estado: 'Activo' }),
    };
    productos = {
      buscarPresentacionVendible: jest.fn().mockResolvedValue(presentacion()),
      listarConComponentes: jest.fn().mockResolvedValue([producto()]),
    };
    stock = {
      unidadesDisponibles: jest.fn().mockResolvedValue(new Map([['p1', 10]])),
    };
    servicio = new CarritoService(
      carritos as unknown as Repository<CarritoOnline>,
      items as unknown as Repository<ItemCarrito>,
      transaccion as unknown as DataSource,
      usuarios as unknown as UsuariosService,
      clientes as unknown as ClientesService,
      productos as unknown as ProductosService,
      stock as unknown as StockVidrieraService,
    );
  });

  describe('ver', () => {
    it('sin carrito devuelve uno vacío', async () => {
      carritos.findOne.mockResolvedValue(null);

      await expect(servicio.ver('u1')).resolves.toEqual({
        items: [],
        cantidadTotal: 0,
        total: 0,
      });
    });

    it('calcula subtotales, total y avisos de cada ítem', async () => {
      filas().mockResolvedValue([
        item(),
        item({
          id: 'i2',
          cantidad: 20,
          producto: producto({ id: 'p3' }),
          modalidad: presentacion({ id: 'm2' }),
        }),
        item({
          id: 'i3',
          producto: producto({ id: 'p2', activo: false, imagenes: [] }),
        }),
      ]);

      stock.unidadesDisponibles.mockResolvedValue(
        new Map([
          ['p1', 10],
          ['p3', 8],
        ]),
      );

      const vista = await servicio.ver('u1');

      expect(vista.cantidadTotal).toBe(24);
      expect(vista.total).toBe(2400);
      expect(vista.items.map((i) => i.aviso)).toEqual([
        null,
        'No hay stock suficiente. Podés llevar hasta 8.',
        'Este producto ya no está disponible.',
      ]);
      expect(vista.items[0]).toMatchObject({
        subtotal: 200,
        imagen: '/chocotorta.jpg',
      });
      expect(vista.items[2].imagen).toBeNull();
    });

    it('un producto sin stock informado cuenta como cero', async () => {
      stock.unidadesDisponibles.mockResolvedValue(new Map());

      const vista = await servicio.ver('u1');

      expect(vista.items[0].aviso).toBe('Sin stock disponible.');
    });
  });

  describe('quién puede usarlo', () => {
    it.each([
      ['sin usuario', () => usuarios.buscarPorId.mockResolvedValue(null)],
      [
        'sin cliente',
        () => clientes.buscarPorPersonaId.mockResolvedValue(null),
      ],
    ])('rechaza a quien está %s', async (_caso, preparar) => {
      preparar();

      await expect(servicio.ver('u1')).rejects.toMatchObject({
        mensaje: 'Solo los clientes pueden usar el carrito.',
      });
    });

    it('rechaza una cuenta que no está activa', async () => {
      clientes.buscarPorPersonaId.mockResolvedValue({ estado: 'Inactivo' });

      await expect(servicio.ver('u1')).rejects.toMatchObject({
        mensaje: 'Tu cuenta no está activa.',
      });
    });
  });

  describe('agregar', () => {
    const datos = { modalidadId: 'm1', cantidad: 3 };

    it('crea el ítem con el precio vigente', async () => {
      await servicio.agregar('u1', datos);

      expect(repoItems.save).toHaveBeenCalledWith(
        expect.objectContaining({ cantidad: 3, precioUnitarioVigente: 100 }),
      );
      expect(repoCarritos.update).toHaveBeenCalled();
    });

    it('si ya estaba, suma la cantidad', async () => {
      repoItems.findOne.mockResolvedValue({ id: 'i1', cantidad: 2 });

      await servicio.agregar('u1', datos);

      expect(repoItems.update).toHaveBeenCalledWith('i1', { cantidad: 5 });
    });

    it('no deja pasar del stock, contando las otras presentaciones', async () => {
      repoItems.find.mockResolvedValue([
        { cantidad: 1, modalidad: { unidadesBase: 8 } },
      ]);

      await expect(servicio.agregar('u1', datos)).rejects.toMatchObject({
        campo: 'cantidad',
      });
      expect(repoItems.save).not.toHaveBeenCalled();
    });

    it('sin stock informado no deja agregar', async () => {
      stock.unidadesDisponibles.mockResolvedValue(new Map());

      await expect(servicio.agregar('u1', datos)).rejects.toMatchObject({
        campo: 'cantidad',
        mensaje: 'Sin stock disponible.',
      });
    });

    it('rechaza una presentación que ya no se vende', async () => {
      productos.buscarPresentacionVendible.mockResolvedValue(null);

      await expect(servicio.agregar('u1', datos)).rejects.toMatchObject({
        mensaje: 'Este producto ya no está disponible.',
      });
    });
  });

  describe('revisarParaComprar', () => {
    it('devuelve las líneas y el total a cobrar', async () => {
      await expect(servicio.revisarParaComprar('u1')).resolves.toMatchObject({
        total: 200,
        lineas: [
          {
            titulo: 'Chocotorta (Porción)',
            categoriaId: 'cat1',
            cantidad: 2,
          },
        ],
      });
    });

    it.each([
      ['sin carrito', () => carritos.findOne.mockResolvedValue(null)],
      ['sin productos', () => filas().mockResolvedValue([])],
    ])('no avanza %s', async (_caso, preparar) => {
      preparar();

      await expect(servicio.revisarParaComprar('u1')).rejects.toMatchObject({
        mensaje: 'Tu carrito está vacío.',
      });
    });

    it('no avanza si falta stock', async () => {
      stock.unidadesDisponibles.mockResolvedValue(new Map());

      await expect(servicio.revisarParaComprar('u1')).rejects.toMatchObject({
        mensaje: expect.stringContaining('ya no tienen stock'),
      });
    });

    it('si cambió un precio, lo actualiza y pide revisar', async () => {
      filas().mockResolvedValue([
        item({ modalidad: presentacion({ precioVenta: 150 }) }),
      ]);

      await expect(servicio.revisarParaComprar('u1')).rejects.toMatchObject({
        mensaje: expect.stringContaining('Cambió el precio de: Chocotorta'),
      });
      expect(repoItems.update).toHaveBeenCalledWith('i1', {
        precioUnitarioVigente: 150,
      });
    });
  });

  it('informa las líneas actuales, con o sin carrito', async () => {
    await expect(servicio.lineasActuales('u1')).resolves.toMatchObject({
      carritoId: 'car1',
      lineas: [expect.objectContaining({ modalidadId: 'm1' })],
    });

    carritos.findOne.mockResolvedValue(null);
    await expect(servicio.lineasActuales('u1')).resolves.toMatchObject({
      carritoId: null,
      lineas: [],
    });
  });

  it('marca el carrito como convertido', async () => {
    await servicio.marcarConvertido(manager, 'car1');

    expect(repoCarritos.update).toHaveBeenCalledWith('car1', {
      estado: 'Convertido',
    });
  });

  describe('modificar y quitar', () => {
    beforeEach(() => repoItems.findOne.mockResolvedValue(item()));

    it('cambia la cantidad por la nueva', async () => {
      await servicio.modificarCantidad('u1', 'i1', { cantidad: 4 });

      expect(repoItems.update).toHaveBeenCalledWith('i1', { cantidad: 4 });
    });

    it('no la cambia si no alcanza el stock', async () => {
      await expect(
        servicio.modificarCantidad('u1', 'i1', { cantidad: 40 }),
      ).rejects.toMatchObject({
        mensaje: 'Sin stock suficiente. La cantidad máxima es 10.',
      });
    });

    it('rechaza un producto que ya no se vende', async () => {
      productos.buscarPresentacionVendible.mockResolvedValue(null);

      await expect(
        servicio.modificarCantidad('u1', 'i1', { cantidad: 1 }),
      ).rejects.toMatchObject({
        mensaje: 'Este producto ya no está disponible.',
      });
    });

    it('quita el ítem', async () => {
      await servicio.quitar('u1', 'i1');

      expect(repoItems.delete).toHaveBeenCalledWith('i1');
    });

    it.each([
      ['no hay carrito', () => (carritoBloqueado = null)],
      ['el ítem no está', () => repoItems.findOne.mockResolvedValue(null)],
    ])('avisa si %s', async (_caso, preparar) => {
      preparar();

      await expect(servicio.quitar('u1', 'i1')).rejects.toMatchObject({
        mensaje: 'Ese producto ya no está en tu carrito.',
      });
    });
  });

  it('el controlador usa siempre el carrito de quien pide', async () => {
    const dobles = {
      ver: jest.fn(),
      agregar: jest.fn(),
      modificarCantidad: jest.fn(),
      quitar: jest.fn(),
    };
    const controlador = new CarritoController(
      dobles as unknown as CarritoService,
    );
    const usuario = { id: 'u1' } as never;

    await controlador.ver(usuario);
    await controlador.agregar(usuario, { modalidadId: 'm1', cantidad: 1 });
    await controlador.modificarCantidad(usuario, 'i1', { cantidad: 2 });
    await controlador.quitar(usuario, 'i1');

    expect(dobles.ver).toHaveBeenCalledWith('u1');
    expect(dobles.agregar).toHaveBeenCalledWith('u1', expect.anything());
    expect(dobles.modificarCantidad).toHaveBeenCalledWith('u1', 'i1', {
      cantidad: 2,
    });
    expect(dobles.quitar).toHaveBeenCalledWith('u1', 'i1');
  });
});
