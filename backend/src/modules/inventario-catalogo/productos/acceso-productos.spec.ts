import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { CategoriasService } from './categorias.service';
import type { CategoriaProducto } from './entities/categoria-producto.entity';
import type { ModalidadProducto } from './entities/modalidad-producto.entity';
import type { Producto } from './entities/producto.entity';
import { ProductosService } from './productos.service';

const repo = () => ({
  find: jest.fn().mockResolvedValue([]),
  findOne: jest.fn(),
  findOneBy: jest.fn(),
  create: jest.fn((d: object) => d),
  save: jest.fn((d: object) => Promise.resolve(d)),
  delete: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('ProductosService', () => {
  let productos: ReturnType<typeof repo>;
  let modalidades: ReturnType<typeof repo>;
  let categorias: ReturnType<typeof repo>;
  let servicio: ProductosService;

  const armar = (resultados: Record<string, unknown> = {}) => {
    const consulta = consultaSimulada(resultados);
    productos.createQueryBuilder.mockReturnValue(consulta.builder);
    return consulta;
  };

  beforeEach(() => {
    productos = repo();
    modalidades = repo();
    categorias = repo();
    servicio = new ProductosService(
      productos as unknown as Repository<Producto>,
      modalidades as unknown as Repository<ModalidadProducto>,
      categorias as unknown as Repository<CategoriaProducto>,
    );
  });

  it.each(['listarActivosDeVidriera', 'listarDeMesaDulce'] as const)(
    '%s trae solo los activos',
    async (metodo) => {
      const consulta = armar({ getMany: [] });

      await expect(servicio[metodo]()).resolves.toEqual([]);

      expect(consulta.textos()).toContain('producto.activo = true');
    },
  );

  it.each([
    'buscarPresentacionesVendibles',
    'listarConComponentes',
    'listarPorIds',
  ] as const)('%s no consulta sin identificadores', async (metodo) => {
    await expect(servicio[metodo]([])).resolves.toEqual([]);
    await servicio[metodo](['x']);

    expect(
      productos.find.mock.calls.length + modalidades.find.mock.calls.length,
    ).toBe(1);
  });

  it('busca presentaciones, productos y categorías', async () => {
    await servicio.buscarPresentacionVendible('m');
    await servicio.buscarPresentacionPorNombre('p', 'Kilo');
    await servicio.buscarPresentacion('m');
    await servicio.cargarCompleto('p');
    await servicio.listarCategorias();
    await servicio.buscarCategoria('c');
    await servicio.listarElaboradosActivos();

    expect(modalidades.findOne).toHaveBeenCalledTimes(3);
    expect(productos.findOne).toHaveBeenCalledTimes(1);
    expect(categorias.findOneBy).toHaveBeenCalledWith({ id: 'c' });
  });

  it('busca por nombre y con presentaciones', async () => {
    const consulta = armar({ getOne: null, getMany: [] });

    await servicio.buscarPorNombre('x');
    await servicio.buscarConPresentaciones('torta', 5);

    expect(consulta.textos()).toContain("translate(lower(producto.nombre), 'áéíóúü', 'aeiouu') LIKE :texto");
  });

  it.each([
    [{}, false],
    [{ texto: 't', categoriaId: 'c', activo: false }, true],
  ])('busca para gestión con %j', async (filtros, filtra) => {
    const consulta = armar({ getManyAndCount: [[], 0] });

    await servicio.buscarParaGestion({ ...filtros, pagina: 1, limite: 10 });

    expect(consulta.textos().includes('producto.activo = :activo')).toBe(
      filtra,
    );
  });

  it('dice qué cajas incluyen un producto', async () => {
    await expect(servicio.compuestosQueIncluyen([])).resolves.toEqual([]);
    armar({ getRawMany: [{ id: 'caja' }] });

    await expect(servicio.compuestosQueIncluyen(['p'])).resolves.toEqual([
      'caja',
    ]);
  });

  it('guarda, bloquea y reemplaza componentes en la transacción', async () => {
    const consulta = consultaSimulada({ getOne: 'bloqueado' });
    const interno = {
      ...repo(),
      createQueryBuilder: () => consulta.builder,
    };
    const manager = {
      getRepository: () => interno,
    } as unknown as EntityManager;

    await servicio.guardarProducto(manager, { nombre: 'x' });
    await servicio.guardarPresentacion(manager, { nombre: 'y' });
    await servicio.reemplazarComponentes(manager, 'p', []);
    await servicio.reemplazarComponentes(manager, 'p', [
      { productoId: 'q', cantidad: 2 },
    ]);

    await expect(servicio.bloquear(manager, 'p')).resolves.toBe('bloqueado');
    expect(interno.delete).toHaveBeenCalledTimes(2);
    expect(interno.save).toHaveBeenCalledTimes(3);
  });
});

describe('CategoriasService: listar y modificar', () => {
  const categoria = () => ({ id: 'a', nombre: 'Tortas', descripcion: 'x' });
  let repositorio: Record<string, jest.Mock>;
  let servicio: CategoriasService;

  beforeEach(() => {
    repositorio = {
      createQueryBuilder: jest.fn(
        () =>
          consultaSimulada({
            getRawMany: [{ ...categoria(), cantidadProductos: 3 }],
          }).builder,
      ),
      findOneBy: jest.fn().mockResolvedValue(categoria()),
      find: jest
        .fn()
        .mockResolvedValue([categoria(), { id: 'b', nombre: 'Tartas' }]),
      save: jest.fn(),
    };
    servicio = new CategoriasService(
      repositorio as unknown as Repository<CategoriaProducto>,
    );
  });

  it('informa cuántos productos tiene cada una', async () => {
    await expect(servicio.listar()).resolves.toEqual([
      expect.objectContaining({ cantidadProductos: 3 }),
    ]);
  });

  it.each([
    [{ nombre: 'Budines', descripcion: 'nueva' }, 'Budines', 'nueva'],
    [{ nombre: 'Tortas' }, 'Tortas', 'x'],
    [{ descripcion: '' }, 'Tortas', null],
  ])('modifica con %j', async (datos, nombre, descripcion) => {
    await servicio.modificar('a', datos);

    expect(repositorio.save).toHaveBeenCalledWith(
      expect.objectContaining({ nombre, descripcion }),
    );
  });

  it('avisa si no existe', async () => {
    repositorio.findOneBy.mockResolvedValue(null);

    await expect(servicio.modificar('z', {})).rejects.toMatchObject({
      mensaje: 'No encontramos esa categoría.',
    });
  });
});
