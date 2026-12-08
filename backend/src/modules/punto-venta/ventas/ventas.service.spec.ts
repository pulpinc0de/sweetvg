import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { DetalleVenta } from './entities/detalle-venta.entity';
import type { Venta } from './entities/venta.entity';
import { VentasService } from './ventas.service';

const linea = {
  productoId: 'pr',
  modalidadId: 'mo',
  cantidad: 2,
  precioUnitario: 100,
};

function armar() {
  const repo = {
    findOne: jest.fn().mockResolvedValue(null),
    findOneBy: jest.fn().mockResolvedValue(null),
    findOneOrFail: jest.fn().mockResolvedValue({ id: 'v1' }),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((datos: object) => ({ ...datos })),
    save: jest.fn((venta: object) => Promise.resolve({ id: 'v1', ...venta })),
    update: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn(),
    manager: undefined as unknown,
  };
  const detalles = { delete: jest.fn(), insert: jest.fn() };
  const manager = {
    getRepository: (entidad: unknown) =>
      entidad === DetalleVenta ? detalles : repo,
  };
  repo.manager = manager;
  return {
    repo,
    detalles,
    manager: manager as unknown as EntityManager,
    servicio: new VentasService(repo as unknown as Repository<Venta>),
  };
}

/** Hace que la próxima consulta devuelva estos resultados. */
function consultar(
  repo: { createQueryBuilder: jest.Mock },
  resultados: Record<string, unknown>,
) {
  const consulta = consultaSimulada(resultados);
  repo.createQueryBuilder.mockReturnValue(consulta.builder);
  return consulta;
}

describe('VentasService', () => {
  describe('venta de una compra online', () => {
    const datos = {
      clienteId: 'c1',
      carritoId: 'ca1',
      montoTotal: 200,
      montoDescuentoCupon: null,
      fechaHoraRetiro: new Date(),
      lineas: [linea],
    };

    it('crea la venta pendiente de pago con sus líneas', async () => {
      const { servicio, manager, detalles } = armar();

      const venta = await servicio.prepararVentaOnline(manager, datos);

      expect(venta).toMatchObject({
        canalOrigen: 'Online',
        estado: 'PendienteDePago',
        montoTotal: 200,
      });
      expect(detalles.delete).toHaveBeenCalledWith({ venta: { id: 'v1' } });
      expect(detalles.insert).toHaveBeenCalledWith([
        expect.objectContaining({ cantidad: 2, producto: { id: 'pr' } }),
      ]);
    });

    it('si se reintenta, actualiza la misma venta; una pagada no se toca', async () => {
      const { servicio, manager, repo } = armar();
      repo.findOne.mockResolvedValueOnce({
        id: 'v9',
        estado: 'PendienteDePago',
      });
      await expect(
        servicio.prepararVentaOnline(manager, datos),
      ).resolves.toMatchObject({ id: 'v9' });

      repo.findOne.mockResolvedValueOnce({ estado: 'Retirada' });
      await expect(
        servicio.prepararVentaOnline(manager, datos),
      ).rejects.toMatchObject({ mensaje: 'Esta compra ya fue pagada.' });
    });

    it('busca la venta de un carrito', async () => {
      const { servicio, repo } = armar();

      await expect(servicio.idDeVentaDelCarrito('ca1')).resolves.toBeNull();
      repo.findOne.mockResolvedValue({ id: 'v1' });
      await expect(servicio.idDeVentaDelCarrito('ca1')).resolves.toBe('v1');
    });

    it('al confirmarse el pago queda por retirar', async () => {
      const { servicio, manager, repo } = armar();

      await servicio.marcarPagada(manager, { id: 'v1' } as Venta);

      expect(repo.update).toHaveBeenCalledWith('v1', {
        estado: 'PagadoPendienteDeRetiro',
      });
    });
  });

  describe('retiro en el local', () => {
    it('marca como retirada una compra pagada y anota cuándo', async () => {
      const { servicio, repo } = armar();
      repo.findOneBy.mockResolvedValue({ estado: 'PagadoPendienteDeRetiro' });

      const venta = await servicio.marcarRetirada('v1');

      expect(venta.estado).toBe('Retirada');
      expect(venta.fechaHoraRetiroEfectivo).toBeInstanceOf(Date);
    });

    it.each([
      [null, 'No encontramos esa compra.'],
      [{ estado: 'Retirada' }, 'Esta compra ya figura como retirada.'],
      [
        { estado: 'PendienteDePago' },
        'Solo se puede marcar como retirada una compra online ya pagada.',
      ],
    ])('rechaza el retiro de %j', async (venta, mensaje) => {
      const { servicio, repo } = armar();
      repo.findOneBy.mockResolvedValue(venta);

      await expect(servicio.marcarRetirada('v1')).rejects.toMatchObject({
        mensaje,
      });
    });
  });

  describe('consultas de un cliente', () => {
    it('limita siempre por el cliente pedido', async () => {
      const { servicio, manager, repo } = armar();

      await servicio.buscarDelCliente('v1', 'c1');
      await servicio.pendientesDeRetiroDelCliente('c1');
      await servicio.pendientesDeRetiroEntre(new Date(), new Date());
      await servicio.historialDelCliente('c1');
      await servicio.historialCompletoDelCliente('c1');
      await servicio.cargarParaConfirmar(manager, 'v1');

      expect(repo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'v1', cliente: { id: 'c1' } },
        }),
      );
      expect(repo.find).toHaveBeenCalledTimes(4);
      expect(repo.findOneOrFail).toHaveBeenCalled();
    });

    it('da la fecha de la última compra válida, o nada', async () => {
      const { servicio, manager, repo } = armar();
      const fecha = new Date();
      consultar(repo, { getRawOne: { ultima: fecha } });
      await expect(servicio.ultimaCompraDelCliente('c1')).resolves.toBe(fecha);

      consultar(repo, { getRawOne: undefined });
      await expect(
        servicio.ultimaCompraDelCliente('c1', manager),
      ).resolves.toBeNull();
    });
  });

  describe('mostrador', () => {
    const datos = {
      clienteId: null,
      empleadoId: 'e1',
      montoTotal: 200,
      ahora: new Date(),
      descuento: null,
      montoDescuentoCupon: null,
      lineas: [linea],
    };

    it('registra una venta a consumidor final sin descuento', async () => {
      const { servicio, manager } = armar();

      await expect(
        servicio.registrarMostrador(manager, datos),
      ).resolves.toMatchObject({
        estado: 'Activa',
        cliente: null,
        porcentajeDescuento: null,
        operadorDescuento: null,
        motivoDescuento: null,
      });
    });

    it('registra el cliente y quién autorizó el descuento', async () => {
      const { servicio, manager, detalles } = armar();

      await expect(
        servicio.registrarMostrador(manager, {
          ...datos,
          clienteId: 'c1',
          descuento: { porcentaje: 10, operadorId: 'u1', motivo: 'frecuente' },
        }),
      ).resolves.toMatchObject({
        cliente: { id: 'c1' },
        porcentajeDescuento: 10,
        operadorDescuento: { id: 'u1' },
        motivoDescuento: 'frecuente',
      });
      expect(detalles.insert).toHaveBeenCalled();
    });

    it('busca en los dos canales o en uno, con cada filtro', async () => {
      const { servicio, repo } = armar();
      const todos = consultar(repo, { getManyAndCount: [[], 0] });
      await servicio.buscarMostrador({ pagina: 1, limite: 10 });
      expect(
        todos.textos().filter((t) => t.startsWith('venta.canalOrigen')),
      ).toHaveLength(2);

      const online = consultar(repo, { getManyAndCount: [[], 0] });
      await servicio.buscarMostrador({
        canal: 'Online',
        numero: 0,
        estado: 'Retirada',
        desde: '2026-11-01',
        hasta: '2026-11-30',
        cliente: 'ana',
        pagina: 1,
        limite: 10,
      });
      expect(online.textos()).not.toContain('venta.canalOrigen = :presencial');
      expect(online.textos()).toContain('venta.numeroVenta = :numero');
      expect(online.textos()).toContain('venta.estado = :estado');
      expect(online.textos()).toContain('persona.apellido ILIKE :texto');

      const local = consultar(repo, { getManyAndCount: [[], 0] });
      await servicio.buscarMostrador({
        canal: 'Presencial',
        pagina: 1,
        limite: 10,
      });
      expect(local.textos().join(' ')).not.toContain(':online');
    });

    it('trae el detalle y bloquea la venta para anularla', async () => {
      const { servicio, manager, repo } = armar();
      await servicio.detalleMostrador('v1');
      await servicio.detalleMostrador('v1', manager);
      expect(repo.findOne).toHaveBeenCalledTimes(2);

      consultar(repo, { getOne: null });
      await expect(
        servicio.bloquearMostrador(manager, 'x'),
      ).resolves.toBeNull();

      consultar(repo, { getOne: { id: 'v1' } });
      await expect(servicio.bloquearMostrador(manager, 'v1')).resolves.toEqual({
        id: 'v1',
      });

      await servicio.marcarAnulada(manager, 'v1');
      expect(repo.update).toHaveBeenCalledWith('v1', { estado: 'Anulada' });
    });
  });

  describe('datos para la campaña y los reportes', () => {
    it('sin clientes o sin ventas no consulta la base', async () => {
      const { servicio, repo } = armar();

      await expect(
        servicio.comprasDeClientes([], new Date(), new Date()),
      ).resolves.toEqual([]);
      await expect(
        servicio.unidadesPorCategoriaDeClientes([]),
      ).resolves.toEqual([]);
      await expect(servicio.comprasValidasConDetalles([])).resolves.toEqual([]);
      await expect(servicio.comprasPorCliente([])).resolves.toEqual(new Map());
      await expect(servicio.conDetalles([])).resolves.toEqual([]);
      expect(repo.createQueryBuilder).not.toHaveBeenCalled();
      expect(repo.find).not.toHaveBeenCalled();
    });

    it('convierte a números lo que la base devuelve como texto', async () => {
      const { servicio, repo } = armar();
      consultar(repo, {
        getRawMany: [
          {
            clienteId: 'c1',
            fechaHora: '2026-11-20T10:00:00Z',
            monto: '150.50',
            numero: 41,
          },
        ],
      });
      await expect(
        servicio.comprasDeClientes(['c1'], new Date(), new Date()),
      ).resolves.toEqual([
        {
          clienteId: 'c1',
          fechaHora: new Date('2026-11-20T10:00:00Z'),
          monto: 150.5,
          comprobante: 'Venta N° 41',
        },
      ]);

      consultar(repo, { getRawMany: [{ clienteId: 'c1', unidades: '6' }] });
      await expect(
        servicio.unidadesPorCategoriaDeClientes(['c1']),
      ).resolves.toEqual([{ clienteId: 'c1', unidades: 6 }]);

      consultar(repo, { getRawMany: [{ clienteId: 'c1', compras: '3' }] });
      await expect(servicio.comprasPorCliente(['c1'])).resolves.toEqual(
        new Map([['c1', 3]]),
      );
    });

    it('ordena los productos por unidades compradas y las pasa a número', async () => {
      const { servicio, repo } = armar();
      const consulta = consultar(repo, {
        getRawMany: [
          { productoId: 'p2', unidades: '12' },
          { productoId: 'p1', unidades: '5' },
        ],
      });
      const desde = new Date('2026-09-07T00:00:00Z');

      await expect(servicio.productosMasVendidos(desde)).resolves.toEqual([
        { productoId: 'p2', unidades: 12 },
        { productoId: 'p1', unidades: 5 },
      ]);
      expect(consulta.textos()).toContain('venta.fechaHora >= :desde');
      expect(consulta.textos()).toContain('SUM(detalle.cantidad)');
    });

    it('trae las ventas con sus renglones', async () => {
      const { servicio, manager, repo } = armar();
      consultar(repo, { getMany: [{ id: 'v1' }] });

      await expect(servicio.comprasValidasConDetalles(['v1'])).resolves.toEqual(
        [{ id: 'v1' }],
      );
      await servicio.conDetalles(['v1']);
      await servicio.conDetalles(['v1'], manager);
      expect(repo.find).toHaveBeenCalledTimes(2);

      const consulta = consultar(repo, { getMany: [] });
      await servicio.paraReporte(new Date(), new Date());
      expect(consulta.textos()).toContain('venta.estado <> :anulada');
      expect(consulta.textos()).toContain(
        'pago.fechaHora BETWEEN :desde AND :hasta',
      );
    });

    it.each([
      [{ canalOrigen: 'Presencial', estado: 'Activa' }, true, false],
      [{ canalOrigen: 'Presencial', estado: 'Anulada' }, false, false],
      [
        { canalOrigen: 'Online', estado: 'PagadoPendienteDeRetiro' },
        true,
        false,
      ],
      [{ canalOrigen: 'Online', estado: 'Retirada' }, true, false],
      [
        {
          canalOrigen: 'Online',
          estado: 'PendienteDePago',
          pago: { estado: 'PendienteConfirmacion' },
        },
        true,
        true,
      ],
      [
        { canalOrigen: 'Online', estado: 'PendienteDePago', pago: null },
        false,
        false,
      ],
    ])(
      'decide si %j retiene el cupón',
      async (venta, retieneCupon, esperandoPago) => {
        const { servicio, repo } = armar();
        repo.findOne.mockResolvedValue({ numeroVenta: 5, ...venta });

        await expect(servicio.situacionParaCupon('v1')).resolves.toEqual({
          numeroVenta: 5,
          retieneCupon,
          esperandoPago,
        });
      },
    );

    it('si la venta no existe no hay situación para el cupón', async () => {
      const { servicio, manager } = armar();

      await expect(
        servicio.situacionParaCupon('x', manager),
      ).resolves.toBeNull();
    });
  });
});
