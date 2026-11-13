import type { AlmacenamientoService } from '../../../integraciones/almacenamiento/almacenamiento.service';
import type { CategoriaProducto } from '../../inventario-catalogo/productos/entities/categoria-producto.entity';
import type { ModalidadProducto } from '../../inventario-catalogo/productos/entities/modalidad-producto.entity';
import type { Producto } from '../../inventario-catalogo/productos/entities/producto.entity';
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
    servicio = new CatalogoPublicoService(
      productos as unknown as ProductosService,
      stock as unknown as StockVidrieraService,
      {
        urlFirmada: (ruta: string) =>
          Promise.resolve(`https://firmada/${ruta}`),
      } as unknown as AlmacenamientoService,
    );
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
