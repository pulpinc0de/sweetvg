import type { CategoriaProducto } from '../../inventario-catalogo/productos/entities/categoria-producto.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import {
  Producto,
  TipoProducto,
} from '../../inventario-catalogo/productos/entities/producto.entity';
import type { ProductosService } from '../../inventario-catalogo/productos/productos.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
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
    tipoProducto: TipoProducto.Elaborado,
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
  let stock: jest.Mocked<Pick<StockVidrieraService, 'cantidadesPorProducto'>>;
  let servicio: CatalogoPublicoService;

  function conStock(cantidades: Record<string, number>) {
    stock.cantidadesPorProducto.mockResolvedValue(
      new Map(Object.entries(cantidades)),
    );
  }

  beforeEach(() => {
    productos = { listarActivosDeVidriera: jest.fn() };
    stock = { cantidadesPorProducto: jest.fn() };
    servicio = new CatalogoPublicoService(
      productos as unknown as ProductosService,
      stock as unknown as StockVidrieraService,
    );
  });

  describe('disponibilidad de productos elaborados', () => {
    it('una presentación está disponible si el stock alcanza para sus unidades', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'oreo', nombre: 'Torta Oreo' }),
      ]);
      conStock({ oreo: 5 });

      const { categorias } = await servicio.consultar({});

      const [porcion, entera] = categorias[0].productos[0].presentaciones;
      expect(porcion.disponible).toBe(true);
      expect(entera.disponible).toBe(false);
      expect(categorias[0].productos[0].disponible).toBe(true);
    });

    it('un producto sin stock se muestra igual, marcado como no disponible', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'rogel', nombre: 'Torta Rogel' }),
      ]);
      conStock({ rogel: 0 });

      const { categorias } = await servicio.consultar({});

      const rogel = categorias[0].productos[0];
      expect(rogel.disponible).toBe(false);
      expect(rogel.presentaciones.every((p) => !p.disponible)).toBe(true);
    });

    it('si nunca se registró stock, cuenta como cero', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'nuevo', nombre: 'Torta Nueva' }),
      ]);
      conStock({});

      const { categorias } = await servicio.consultar({});

      expect(categorias[0].productos[0].disponible).toBe(false);
    });

    it('devuelve el precio vigente de cada presentación', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        producto({ id: 'a', nombre: 'A' }),
      ]);
      conStock({ a: 8 });

      const { categorias } = await servicio.consultar({});

      expect(
        categorias[0].productos[0].presentaciones.map((p) => p.precio),
      ).toEqual([3000, 24000]);
    });
  });

  describe('cajas y packs', () => {
    const alfajores = producto({ id: 'alf', nombre: 'Alfajores' });
    const cupcakes = producto({ id: 'cup', nombre: 'Cupcakes' });
    const caja = (componentes: Producto['componentes']) =>
      producto({
        id: 'caja',
        nombre: 'Caja clásica',
        tipoProducto: TipoProducto.Compuesto,
        categoria: CAJAS as CategoriaProducto,
        modalidades: [presentacion('Caja', 1, 17000)],
        componentes,
      });

    it('cuenta cuántas se pueden armar con el componente que más limita', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        caja([
          { cantidad: 6, componente: alfajores },
          { cantidad: 2, componente: cupcakes },
        ] as Producto['componentes']),
      ]);
      conStock({ alf: 60, cup: 1 }); // alfajores alcanzan para 10 cajas; cupcakes, para 0

      const { categorias } = await servicio.consultar({});

      expect(categorias[0].productos[0].disponible).toBe(false);

      conStock({ alf: 60, cup: 4 }); // ahora los cupcakes alcanzan para 2 cajas
      const segunda = await servicio.consultar({});
      expect(segunda.categorias[0].productos[0].disponible).toBe(true);
    });

    it('lee el stock de los componentes, no el de la caja', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([
        caja([
          { cantidad: 6, componente: alfajores },
        ] as Producto['componentes']),
      ]);
      conStock({ alf: 6 });

      await servicio.consultar({});

      expect(stock.cantidadesPorProducto).toHaveBeenCalledWith(['alf']);
    });

    it('un componente inactivo impide armar la caja', async () => {
      const inactivo = producto({
        id: 'viejo',
        nombre: 'Viejo',
        activo: false,
      });
      productos.listarActivosDeVidriera.mockResolvedValue([
        caja([
          { cantidad: 1, componente: inactivo },
        ] as Producto['componentes']),
      ]);
      conStock({ viejo: 50 });

      const { categorias } = await servicio.consultar({});

      expect(categorias[0].productos[0].disponible).toBe(false);
    });

    it('una caja sin componentes no se puede vender', async () => {
      productos.listarActivosDeVidriera.mockResolvedValue([caja([])]);
      conStock({});

      const { categorias } = await servicio.consultar({});

      expect(categorias[0].productos[0].disponible).toBe(false);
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
          tipoProducto: TipoProducto.Compuesto,
          componentes: [],
        }),
      ]);
      conStock({ choco: 8 });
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
    conStock({});

    expect(await servicio.consultar({})).toEqual({
      categorias: [],
      categoriasDisponibles: [],
    });
    expect(stock.cantidadesPorProducto).toHaveBeenCalledWith([]);
  });
});
