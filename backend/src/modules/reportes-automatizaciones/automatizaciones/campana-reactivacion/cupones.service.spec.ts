import type { EntityManager, Repository } from 'typeorm';
import type { PreciosService } from '../../../inventario-catalogo/precios/precios.service';
import type { VentasService } from '../../../punto-venta/ventas/ventas.service';
import { aplicado, CuponesService, describirCupon } from './cupones.service';
import type { ClienteCampana } from './entities/cliente-campana.entity';

const futuro = new Date('2999-01-01T12:00:00Z');
const contacto = (datos: object = {}) => ({
  id: 'cu1',
  codigoCupon: 'ABCD1234',
  porcentajeCupon: 10,
  fechaVencimientoCodigo: futuro,
  categoriaCupon: { id: 't', nombre: 'Tortas' },
  ventaCupon: null,
  cliente: { id: 'c1', persona: { nombre: 'Ana', apellido: 'Pérez' } },
  ...datos,
});

describe('CuponesService', () => {
  let repo: Record<string, jest.Mock> & { manager?: object };
  let ventas: { situacionParaCupon: jest.Mock };
  let precios: { vigentesDePresentaciones: jest.Mock };
  let servicio: CuponesService;

  beforeEach(() => {
    repo = {
      find: jest.fn().mockResolvedValue([contacto()]),
      findOne: jest.fn().mockResolvedValue(contacto()),
      update: jest.fn(),
    };
    repo.manager = { getRepository: () => repo };
    ventas = {
      situacionParaCupon: jest.fn().mockResolvedValue({ retieneCupon: false }),
    };
    precios = {
      vigentesDePresentaciones: jest
        .fn()
        .mockResolvedValue(new Map([['m1', { costoTotal: 50 }]])),
    };
    servicio = new CuponesService(
      repo as unknown as Repository<ClienteCampana>,
      ventas as unknown as VentasService,
      precios as unknown as PreciosService,
    );
  });

  it('da el primer cupón disponible del cliente', async () => {
    ventas.situacionParaCupon.mockResolvedValue({ retieneCupon: true });
    repo.find.mockResolvedValue([
      contacto({ id: 'usado', ventaCupon: { id: 'v9' } }),
      contacto({ categoriaCupon: null }),
    ]);

    await expect(servicio.delCliente('c1')).resolves.toMatchObject({
      id: 'cu1',
      categoriaId: null,
      categoria: null,
      cliente: 'Ana Pérez',
    });
  });

  it.each([
    [{ ventaCupon: { id: 'propia' } }],
    [{ ventaCupon: { id: 'anulada' } }],
  ])('sigue disponible con %j', async (datos) => {
    repo.find.mockResolvedValue([contacto(datos)]);

    await expect(servicio.delCliente('c1', 'propia')).resolves.not.toBeNull();
  });

  it('sin cupones disponibles no da ninguno', async () => {
    repo.find.mockResolvedValue([]);

    await expect(servicio.delCliente('c1')).resolves.toBeNull();
  });

  it('busca por código sin importar cómo se escribió', async () => {
    await expect(servicio.porCodigo('abcd-1234')).resolves.toMatchObject({
      codigo: 'ABCD1234',
    });
    expect(repo.findOne.mock.calls[0][0].where).toEqual({
      codigoCupon: 'ABCD1234',
    });
  });

  it.each([
    [null, 'No encontramos ese cupón'],
    [contacto({ fechaVencimientoCodigo: new Date('2000-01-01') }), 'venció'],
  ])('rechaza el código (%#)', async (encontrado, mensaje) => {
    repo.findOne.mockResolvedValue(encontrado);

    await expect(servicio.porCodigo('x')).rejects.toMatchObject({
      mensaje: expect.stringContaining(mensaje),
    });
  });

  it.each([
    [{ retieneCupon: true, esperandoPago: true }, 'espera la confirmación'],
    [{ retieneCupon: true, numeroVenta: 9 }, 'venta N° 9'],
  ])('rechaza un cupón tomado (%j)', async (situacion, mensaje) => {
    repo.findOne.mockResolvedValue(contacto({ ventaCupon: { id: 'v' } }));
    ventas.situacionParaCupon.mockResolvedValue(situacion);

    await expect(servicio.porCodigo('x')).rejects.toMatchObject({
      mensaje: expect.stringContaining(mensaje),
    });
  });

  const linea = (categoriaId: string, modalidadId = 'm1') => ({
    modalidadId,
    categoriaId,
    cantidad: 2,
    precioUnitario: 100,
  });

  it('calcula el descuento sin bajar del costo', async () => {
    await expect(
      servicio.calcular({ porcentaje: 10, categoriaId: null }, [
        linea('t'),
        linea('t', 'sin-costo'),
      ]),
    ).resolves.toEqual({ porLinea: [20, 0], total: 20 });
  });

  const cupon = (categoriaId: string | null) =>
    ({ porcentaje: 10, categoriaId, categoria: 'Tortas' }) as never;

  it('exige que haya algún descuento', async () => {
    await expect(
      servicio.exigirDescuento(cupon('t'), [linea('t')], 'codigoCupon'),
    ).resolves.toMatchObject({ total: 20 });
  });

  it.each([
    ['t', 't', 'sin-costo', 'no tienen descuento'],
    [null, 't', 'sin-costo', 'no tienen descuento'],
    ['t', 'otra', 'm1', 'agregá algún producto'],
  ])(
    'avisa por qué no descuenta (%s, %s)',
    async (delCupon, deLinea, modalidad, mensaje) => {
      await expect(
        servicio.exigirDescuento(
          cupon(delCupon),
          [linea(deLinea, modalidad)],
          'codigoCupon',
        ),
      ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
    },
  );

  describe('vincular a una venta', () => {
    const manager = (filas: object[]) =>
      ({
        getRepository: () => repo,
        query: jest.fn().mockResolvedValue(filas),
      }) as unknown as EntityManager;
    const fila = (ventaCuponId: string | null, vence = futuro) => ({
      ventaCuponId,
      fechaVencimientoCodigo: vence,
    });

    it.each([null, 'v1', 'anulada'])('vincula (antes: %s)', async (antes) => {
      await servicio.vincular(manager([fila(antes)]), 'cu1', 'v1');

      expect(repo.update).toHaveBeenCalledWith('cu1', {
        ventaCupon: { id: 'v1' },
      });
    });

    it.each([[[]], [[fila(null, new Date('2000-01-01'))]]])(
      'no vincula uno vencido (%#)',
      async (filas) => {
        await expect(
          servicio.vincular(manager(filas), 'cu1', 'v1'),
        ).rejects.toMatchObject({
          mensaje: expect.stringContaining('venció recién'),
        });
      },
    );

    it('no vincula uno recién usado', async () => {
      ventas.situacionParaCupon.mockResolvedValue({ retieneCupon: true });

      await expect(
        servicio.vincular(manager([fila('otra')]), 'cu1', 'v1'),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('se acaba de usar'),
      });
    });

    it('lo libera', async () => {
      await servicio.liberar(manager([]), 'v1');

      expect(repo.update).toHaveBeenCalledWith(
        { ventaCupon: { id: 'v1' } },
        { ventaCupon: null },
      );
    });
  });

  it('muestra el cupón usado en una venta', async () => {
    await expect(servicio.deLaVenta('v1', null)).resolves.toBeNull();
    await expect(servicio.deLaVenta('v1', 30)).resolves.toMatchObject({
      codigo: 'ABCD1234',
      monto: 30,
    });
    repo.findOne.mockResolvedValue(null);
    await expect(servicio.deLaVenta('v1', 30)).resolves.toBeNull();
  });

  it('describe el cupón en palabras', () => {
    expect(
      aplicado({ codigo: 'x', porcentaje: 10, categoria: null }, 5),
    ).toEqual({
      codigo: 'x',
      porcentaje: 10,
      vale: 'toda la vidriera',
      monto: 5,
    });
    expect(
      describirCupon({ porcentaje: 10, categoria: 'Tortas', vence: futuro }),
    ).toContain('10% de descuento en');
  });
});
