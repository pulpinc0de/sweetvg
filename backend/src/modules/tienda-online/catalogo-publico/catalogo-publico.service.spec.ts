import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { CategoriaProducto } from '../../inventario-catalogo/productos/entities/categoria-producto.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import { CatalogoPublicoService } from './catalogo-publico.service';

const TORTAS = { id: 'c-tortas', nombre: 'Tortas', descripcion: null };
const CAJAS = { id: 'c-cajas', nombre: 'Cajas dulces', descripcion: null };

function presentacion(
  nombre: string,
  unidadesBase: number,
  precioVenta: number,
): ModalidadProducto {
  return {
    id: `m-${nombre}`,
    nombre,
    unidadesBase,
    precioVenta,
    activo: true,
  } as ModalidadProducto;
}

function producto(datos: Partial<Producto> & { id: string; nombre: string }) {
  return {
    descripcion: null,
    imagenes: [],
    categoria: TORTAS as CategoriaProducto,
    modalidades: [
      presentacion('Porción', 1, 3000),
      presentacion('Entera', 8, 24000),
    ],
    componentes: [],
    activo: true,
    ...datos,
  } as Producto;
}

describe('CatalogoPublicoService', () => {
  let productos: jest.Mocked<Pick<ProductosService, 'listarActivosDeVidriera'>>;
  let stock: jest.Mocked<Pick<StockVidrieraService, 'unidadesDisponibles'>>;
  let ventas: jest.Mocked<
    Pick<
      VentasService,
      | 'productosMasVendidos'
      | 'unidadesPorProductoDeClientes'
      | 'unidadesPorCategoriaDeClientes'
    >
  >;
  let carrito: jest.Mocked<Pick<CarritoService, 'clienteActivo'>>;
  let servicio: CatalogoPublicoService;

  /** Unidades base que informa el servicio de stock para cada producto. */
  function conUnidades(unidades: Record<string, number>) {
    stock.unidadesDisponibles.mockResolvedValue(
      new Map(Object.entries(unidades)),
    );
  }

  beforeEach(() => {
    productos = { listarActivosDeVidriera: jest.fn() };
    stock = { unidadesDisponibles: jest.fn() };
    ventas = {
      productosMasVendidos: jest.fn(),
      unidadesPorProductoDeClientes: jest.fn(),
      unidadesPorCategoriaDeClientes: jest.fn(),
    };
    carrito = { clienteActivo: jest.fn() };
    servicio = new CatalogoPublicoService(
      productos as unknown as ProductosService,
      stock as unknown as StockVidrieraService,
      {
        urlFirmada: (ruta: string) =>
          Promise.resolve(`https://firmada/${ruta}`),
      } as unknown as AlmacenamientoService,
      ventas as unknown as VentasService,
      carrito as unknown as CarritoService,
    );
  });

  describe('más vendidos', () => {
    const fila = (productoId: string, unidades: number) => ({
      productoId,
      unidades,
    });

    beforeEach(() => {
      productos.listarActivosDeVidriera.mockResolvedValue(
        ['a', 'b', 'c', 'd', 'e'].map((id) => producto({ id, nombre: id })),
      );
      conUnidades({ a: 8, b: 8, c: 0, d: 8, e: 8 });
    });

    it('devuelve los más comprados, en el orden del ranking', async () => {
      ventas.productosMasVendidos.mockResolvedValue([
        fila('c', 30),
        fila('a', 20),
        fila('e', 10),
        fila('b', 5),
        fila('d', 1),
      ]);

      const { productos: lista, conPrecios } = await servicio.masVendidos();

      expect(conPrecios).toBe(true);
      expect(lista.map((p) => p.id)).toEqual(['c', 'a', 'e', 'b', 'd']);
      expect(lista[0].disponible).toBe(false);
      expect(lista[1].presentaciones[0].precio).toBe(3000);
    });

    it('mira los últimos 90 días', async () => {
      ventas.productosMasVendidos.mockResolvedValue([]);
      const antes = Date.now();

      await servicio.masVendidos();

      const [desde] = ventas.productosMasVendidos.mock.calls[0];
      const dias = (antes - desde.getTime()) / (24 * 60 * 60 * 1000);
      expect(dias).toBeGreaterThanOrEqual(90);
      expect(dias).toBeLessThan(90.01);
    });

    it('omite lo que ya no se vende en la vidriera', async () => {
      ventas.productosMasVendidos.mockResolvedValue([
        fila('retirado', 99),
        fila('a', 3),
      ]);

      const { productos: lista } = await servicio.masVendidos();

      expect(lista.map((p) => p.id)).not.toContain('retirado');
      expect(lista[0].id).toBe('a');
    });

    it('sin ventas muestra igual las tortas, en el orden del catálogo', async () => {
      ventas.productosMasVendidos.mockResolvedValue([]);

      const { productos: lista } = await servicio.masVendidos();

      expect(lista.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    });

    it('solo muestra tortas y tartas: lo demás no entra aunque se venda más', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({
          id: 'caja',
          nombre: 'Caja',
          categoria: CAJAS as CategoriaProducto,
        }),
        producto({ id: 'torta', nombre: 'Torta' }),
      ]);
      ventas.productosMasVendidos.mockResolvedValue([
        fila('caja', 90),
        fila('torta', 1),
      ]);

      const { productos: lista } = await servicio.masVendidos();

      expect(lista.map((p) => p.id)).toEqual(['torta']);
    });

    it('las tartas también entran entre los más vendidos', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({
          id: 'tarta',
          nombre: 'Tarta de limón',
          categoria: { id: 'c-tartas', nombre: 'Tartas' } as CategoriaProducto,
        }),
        producto({ id: 'torta', nombre: 'Torta' }),
      ]);
      ventas.productosMasVendidos.mockResolvedValue([
        fila('tarta', 9),
        fila('torta', 1),
      ]);

      const { productos: lista } = await servicio.masVendidos();

      expect(lista.map((p) => p.id)).toEqual(['tarta', 'torta']);
    });

    it('muestra hasta 8 productos', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue(
        Array.from({ length: 12 }, (_, i) =>
          producto({ id: `t${i}`, nombre: `Torta ${i}` }),
        ),
      );
      ventas.productosMasVendidos.mockResolvedValue([]);

      const { productos: lista } = await servicio.masVendidos();

      expect(lista).toHaveLength(8);
    });

    it('las tortas que se vendieron van antes que las que no', async () => {
      ventas.productosMasVendidos.mockResolvedValue([
        fila('d', 4),
        fila('b', 2),
      ]);

      const { productos: lista } = await servicio.masVendidos();

      expect(lista.map((p) => p.id)).toEqual(['d', 'b', 'a', 'c', 'e']);
    });

    it('sin sesión no informa precios ni disponibilidad', async () => {
      ventas.productosMasVendidos.mockResolvedValue([fila('a', 3)]);

      const { productos: lista, conPrecios } =
        await servicio.masVendidos(false);

      expect(conPrecios).toBe(false);
      expect(lista[0].disponible).toBeNull();
      expect(lista[0].presentaciones.every((p) => p.precio === null)).toBe(
        true,
      );
    });
  });

  describe('favoritos', () => {
    const compra = (productoId: string, unidades: number) => ({
      clienteId: 'cl1',
      productoId,
      producto: productoId,
      unidades,
    });

    beforeEach(() => {
      carrito.clienteActivo.mockResolvedValue({ id: 'cl1' } as never);
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 't1', nombre: 'Oreo' }),
        producto({ id: 't2', nombre: 'Rogel' }),
        producto({ id: 't3', nombre: 'Chocotorta' }),
        producto({
          id: 'c1',
          nombre: 'Caja',
          categoria: CAJAS as CategoriaProducto,
        }),
      ]);
      conUnidades({ t1: 8, t2: 8, t3: 8, c1: 8 });
    });

    it('primero lo que más compró y después lo que le gusta, sin repetir', async () => {
      ventas.unidadesPorProductoDeClientes.mockResolvedValue([compra('t2', 5)]);
      ventas.unidadesPorCategoriaDeClientes.mockResolvedValue([
        {
          clienteId: 'cl1',
          categoriaId: 'c-tortas',
          categoria: 'Tortas',
          unidades: 5,
        },
      ]);

      const { productos: lista, conPrecios } = await servicio.favoritos('u1');

      expect(conPrecios).toBe(true);
      expect(lista.map((p) => p.id)).toEqual(['t2', 't1', 't3']);
    });

    it('lo que ya no se vende no aparece, aunque lo haya comprado', async () => {
      ventas.unidadesPorProductoDeClientes.mockResolvedValue([
        compra('retirado', 9),
        compra('c1', 2),
      ]);
      ventas.unidadesPorCategoriaDeClientes.mockResolvedValue([]);

      const { productos: lista } = await servicio.favoritos('u1');

      expect(lista.map((p) => p.id)).toEqual(['c1']);
    });

    it('un cliente que todavía no compró no tiene favoritos', async () => {
      ventas.unidadesPorProductoDeClientes.mockResolvedValue([]);
      ventas.unidadesPorCategoriaDeClientes.mockResolvedValue([]);

      await expect(servicio.favoritos('u1')).resolves.toEqual({
        conPrecios: true,
        productos: [],
      });
    });
  });

  describe('disponibilidad', () => {
    it('una presentación está disponible si las unidades alcanzan para ella', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'oreo', nombre: 'Torta Oreo' }),
      ]);
      conUnidades({ oreo: 5 });

      const { categorias } = await servicio.consultar({});

      const [porcion, entera] = categorias[0].productos[0].presentaciones;
      expect(porcion.disponible).toBe(true);
      expect(entera.disponible).toBe(false);
      expect(categorias[0].productos[0].disponible).toBe(true);
    });

    it('un producto sin unidades se muestra igual, marcado como no disponible', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'rogel', nombre: 'Torta Rogel' }),
      ]);
      conUnidades({ rogel: 0 });

      const { categorias } = await servicio.consultar({});

      const rogel = categorias[0].productos[0];
      expect(rogel.disponible).toBe(false);
      expect(rogel.presentaciones.every((p) => !p.disponible)).toBe(true);
    });

    it('un producto del que no se informan unidades cuenta como sin stock', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'nuevo', nombre: 'Torta Nueva' }),
      ]);
      conUnidades({});

      const { categorias } = await servicio.consultar({});

      expect(categorias[0].productos[0].disponible).toBe(false);
    });

    it('devuelve el precio vigente de cada presentación', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'a', nombre: 'A' }),
      ]);
      conUnidades({ a: 8 });

      const { categorias } = await servicio.consultar({});

      expect(
        categorias[0].productos[0].presentaciones.map((p) => p.precio),
      ).toEqual([3000, 24000]);
    });
  });

  describe('búsqueda y filtros', () => {
    beforeEach(() => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({
          id: 'choco',
          nombre: 'Chocotorta',
          descripcion: 'Con dulce de leche',
        }),
        producto({
          id: 'caja',
          nombre: 'Caja dulce',
          categoria: CAJAS as CategoriaProducto,
        }),
      ]);
      conUnidades({ choco: 8 });
    });

    it('busca sin distinguir mayúsculas ni tildes, en el nombre y la descripción', async () => {
      const porNombre = await servicio.consultar({ busqueda: 'CHOCÓTORTA' });
      expect(porNombre.categorias[0].productos.map((p) => p.nombre)).toEqual([
        'Chocotorta',
      ]);

      const porDescripcion = await servicio.consultar({
        busqueda: 'dulce de leche',
      });
      expect(porDescripcion.categorias[0].productos[0].nombre).toBe(
        'Chocotorta',
      );
    });

    it('filtra por categoría', async () => {
      const { categorias } = await servicio.consultar({
        categoriaId: CAJAS.id,
      });

      expect(categorias).toHaveLength(1);
      expect(categorias[0].nombre).toBe('Cajas dulces');
    });

    it('los filtros disponibles no dependen de la búsqueda', async () => {
      const { categorias, categoriasDisponibles } = await servicio.consultar({
        busqueda: 'chocotorta',
      });

      expect(categorias).toHaveLength(1);
      expect(categoriasDisponibles.map((c) => c.nombre)).toEqual([
        'Tortas',
        'Cajas dulces',
      ]);
    });

    it('si nada coincide, devuelve el catálogo vacío', async () => {
      const { categorias } = await servicio.consultar({ busqueda: 'pizza' });

      expect(categorias).toEqual([]);
    });
  });

  it('sin productos activos, devuelve todo vacío', async () => {
    productos.listarActivosDeVidriera.mockResolvedValue([]);
    conUnidades({});

    expect(await servicio.consultar({})).toEqual({
      conPrecios: true,
      categorias: [],
      categoriasDisponibles: [],
    });
  });

  it('sin sesión no informa precios ni disponibilidad', async () => {
    productos.listarActivosDeVidriera.mockResolvedValue([
      producto({ id: 'torta', nombre: 'Torta' }),
    ]);
    conUnidades({ torta: 10 });

    const respuesta = await servicio.consultar({}, false);
    const primero = respuesta.categorias[0].productos[0];
    expect(respuesta.conPrecios).toBe(false);
    expect(primero.disponible).toBeNull();
    expect(
      primero.presentaciones.every(
        (p) => p.precio === null && p.disponible === null,
      ),
    ).toBe(true);
  });
});
