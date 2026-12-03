import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { MedioPago } from './entities/medio-pago.entity';
import type { Pago } from './entities/pago.entity';
import { PagosService } from './pagos.service';

const billetera = { id: 'm1', nombre: 'Billetera virtual' };

/** El repositorio de pagos y el de medios de pago, simulados. */
function armar() {
  const repo = {
    findOne: jest.fn().mockResolvedValue(null),
    findOneBy: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((datos: object) => ({ ...datos })),
    save: jest.fn((pago: object) => Promise.resolve(pago)),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn(),
    manager: undefined as unknown,
  };
  const medios = { findOneByOrFail: jest.fn().mockResolvedValue(billetera) };
  const manager = {
    getRepository: (entidad: unknown) =>
      entidad === MedioPago ? medios : repo,
  };
  repo.manager = manager;
  return {
    repo,
    medios,
    manager: manager as unknown as EntityManager,
    servicio: new PagosService(repo as unknown as Repository<Pago>),
  };
}

describe('PagosService', () => {
  describe('preparar un pago online', () => {
    it('crea el pago total de la venta, a la espera de confirmación', async () => {
      const { servicio, manager } = armar();

      const pago = await servicio.prepararPagoOnline(manager, {
        id: 'v1',
        montoTotal: 500,
      } as never);

      expect(pago).toMatchObject({
        tipo: 'Total',
        monto: 500,
        estado: 'PendienteConfirmacion',
        venta: { id: 'v1' },
        medioPago: billetera,
      });
    });

    it('si se reintenta, reabre el mismo pago', async () => {
      const { servicio, manager, repo } = armar();
      repo.findOne.mockResolvedValue({ id: 'p1', estado: 'Rechazado' });

      const pago = await servicio.prepararPagoOnline(manager, {
        id: 'v1',
        montoTotal: 800,
      } as never);

      expect(pago).toMatchObject({ id: 'p1', monto: 800 });
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('no permite pagar dos veces la compra', async () => {
      const { servicio, manager, repo } = armar();
      repo.findOne.mockResolvedValue({ estado: 'Completado' });

      await expect(
        servicio.prepararPagoOnline(manager, { id: 'v1' } as never),
      ).rejects.toMatchObject({ mensaje: 'Esta compra ya fue pagada.' });
    });

    it('crea la seña del pedido por el monto de la seña', async () => {
      const { servicio, manager } = armar();

      const pago = await servicio.prepararPagoSena(manager, {
        id: 'pe1',
        montoSena: 300,
      });

      expect(pago).toMatchObject({
        tipo: 'Sena',
        monto: 300,
        pedido: { id: 'pe1' },
      });
    });

    it('reabre la seña existente y no deja pagarla dos veces', async () => {
      const { servicio, manager, repo } = armar();
      repo.findOne.mockResolvedValueOnce({ id: 'p1', estado: 'Rechazado' });

      await expect(
        servicio.prepararPagoSena(manager, { id: 'pe1', montoSena: 300 }),
      ).resolves.toMatchObject({ id: 'p1' });

      repo.findOne.mockResolvedValueOnce({ estado: 'Completado' });
      await expect(
        servicio.prepararPagoSena(manager, { id: 'pe1', montoSena: 300 }),
      ).rejects.toMatchObject({
        mensaje: 'La seña de este pedido ya fue pagada.',
      });
    });

    it('crea o reabre el pago del saldo por lo que falta', async () => {
      const { servicio, manager, repo } = armar();

      await expect(
        servicio.prepararPagoSaldoOnline(manager, 'pe1', 700),
      ).resolves.toMatchObject({ tipo: 'Saldo', monto: 700 });

      repo.findOne.mockResolvedValueOnce({ id: 'p9' });
      await expect(
        servicio.prepararPagoSaldoOnline(manager, 'pe1', 700),
      ).resolves.toMatchObject({
        id: 'p9',
        estado: 'PendienteConfirmacion',
      });
    });
  });

  describe('cobros del mostrador', () => {
    const ahora = new Date('2026-11-20T10:00:00-03:00');
    const datos = {
      monto: 100,
      medio: 'Efectivo' as const,
      montoRecibido: 200,
      comprobante: null,
      ahora,
    };

    it('asienta el cobro de un pedido ya completado', async () => {
      const { servicio, manager, medios } = armar();

      const pago = await servicio.registrarCobroPresencial(manager, {
        ...datos,
        pedidoId: 'pe1',
        tipo: 'Saldo',
      });

      expect(medios.findOneByOrFail).toHaveBeenCalledWith({
        nombre: 'Efectivo',
      });
      expect(pago).toMatchObject({
        estado: 'Completado',
        tipo: 'Saldo',
        montoRecibido: 200,
        idOperacionExterno: null,
        pedido: { id: 'pe1' },
      });
    });

    it('asienta el pago total de una venta', async () => {
      const { servicio, manager } = armar();

      await expect(
        servicio.registrarPagoDeVenta(manager, { ...datos, ventaId: 'v1' }),
      ).resolves.toMatchObject({
        tipo: 'Total',
        estado: 'Completado',
        venta: { id: 'v1' },
      });
    });
  });

  describe('cierre de caja', () => {
    it('bloquea el pago de la venta junto con su cierre', async () => {
      const { servicio, manager, repo } = armar();
      const consulta = consultaSimulada({ getOne: { id: 'p1' } });
      repo.createQueryBuilder.mockReturnValue(consulta.builder);

      await expect(servicio.bloquearDeVenta(manager, 'v1')).resolves.toEqual({
        id: 'p1',
      });
      expect(consulta.textos()).toContain('pago.ventaId = :ventaId');
    });

    it('sin cobros pendientes no vuelve a consultar', async () => {
      const { servicio, manager, repo } = armar();
      repo.createQueryBuilder.mockReturnValue(
        consultaSimulada({ getMany: [] }).builder,
      );

      await expect(
        servicio.tomarCobrosSinCierre(manager, ['Efectivo']),
      ).resolves.toEqual([]);
      expect(repo.find).not.toHaveBeenCalled();
    });

    it('relee los cobros bloqueados con su venta y su pedido', async () => {
      const { servicio, manager, repo } = armar();
      repo.createQueryBuilder.mockReturnValue(
        consultaSimulada({ getMany: [{ id: 'p1' }] }).builder,
      );
      repo.find.mockResolvedValue([{ id: 'p1', monto: 10 }]);

      await expect(
        servicio.tomarCobrosSinCierre(manager, ['Efectivo']),
      ).resolves.toEqual([{ id: 'p1', monto: 10 }]);
    });

    it('anota el cierre solo si hay cobros', async () => {
      const { servicio, manager, repo } = armar();

      await servicio.asignarCierre(manager, [], 'c1');
      expect(repo.update).not.toHaveBeenCalled();

      await servicio.asignarCierre(manager, ['p1'], 'c1');
      expect(repo.update).toHaveBeenCalledWith(expect.anything(), {
        cierreCaja: { id: 'c1' },
      });
    });

    it('trae los cobros de un cierre', async () => {
      const { servicio, repo } = armar();

      await servicio.delCierre('c1');

      expect(repo.find).toHaveBeenCalledWith(
        expect.objectContaining({ where: { cierreCaja: { id: 'c1' } } }),
      );
    });

    it('suma lo cobrado online desde el cierre anterior, o desde siempre', async () => {
      const { servicio, repo } = armar();

      await servicio.onlineEntre(null, new Date());
      await servicio.onlineEntre(new Date(0), new Date());

      const condiciones = repo.find.mock.calls.map(
        ([opciones]) =>
          (opciones as { where: { fechaHora: { type: string } } }).where
            .fechaHora.type,
      );
      expect(condiciones).toEqual(['lessThanOrEqual', 'and']);
    });
  });

  describe('buscar cobros de pedidos', () => {
    it('sin filtros trae los completados, del más reciente al más antiguo', async () => {
      const { servicio, repo } = armar();
      const consulta = consultaSimulada({
        getManyAndCount: [[{ id: 'p' }], 1],
      });
      repo.createQueryBuilder.mockReturnValue(consulta.builder);

      await expect(
        servicio.buscarCobrosDePedidos({ pagina: 2, limite: 10 }),
      ).resolves.toEqual({ filas: [{ id: 'p' }], total: 1 });
      expect(consulta.llamadas).toContainEqual(['skip', [10]]);
      expect(consulta.textos()).not.toContain('pedido.numeroPedido = :numero');
    });

    it('aplica todos los filtros pedidos', async () => {
      const { servicio, repo } = armar();
      const consulta = consultaSimulada({ getManyAndCount: [[], 0] });
      repo.createQueryBuilder.mockReturnValue(consulta.builder);

      await servicio.buscarCobrosDePedidos({
        numero: 0,
        cliente: 'ana_',
        desde: '2026-11-01',
        hasta: '2026-11-30',
        concepto: 'Sena',
        pagina: 1,
        limite: 10,
      });

      const textos = consulta.textos();
      expect(textos).toContain('pedido.numeroPedido = :numero');
      expect(textos).toContain('pago.tipo = :concepto');
      expect(textos.filter((t) => t.includes('::date'))).toHaveLength(2);
      expect(textos).toContain('persona.telefono ILIKE :texto');
      expect(consulta.llamadas).toContainEqual([
        'andWhere',
        [expect.anything(), { texto: '%ana\\_%' }],
      ]);
    });
  });

  describe('pagos de un pedido y confirmación', () => {
    it('lista los pagos del pedido, dentro o fuera de una transacción', async () => {
      const { servicio, manager, repo } = armar();

      await servicio.delPedido('pe1');
      await servicio.delPedido('pe1', manager);

      expect(repo.find).toHaveBeenCalledTimes(2);
    });

    it('anota la orden de la billetera y busca por identificador', async () => {
      const { servicio, repo } = armar();

      await servicio.registrarOrdenExterna('p1', 'ORD1');
      await servicio.buscarPorId('p1');

      expect(repo.update).toHaveBeenCalledWith('p1', {
        idOperacionExterno: 'ORD1',
      });
      expect(repo.findOneBy).toHaveBeenCalledWith({ id: 'p1' });
    });

    it('bloquea el pago con su venta o su pedido', async () => {
      const { servicio, manager, repo } = armar();
      const consulta = consultaSimulada({ getOne: null });
      repo.createQueryBuilder.mockReturnValue(consulta.builder);

      await expect(servicio.buscarBloqueado(manager, 'p1')).resolves.toBeNull();
      expect(consulta.textos()).toContain('pago.id = :id');
    });

    it('completa el pago con el número de orden como comprobante', async () => {
      const { servicio, manager, repo } = armar();

      await servicio.completar(manager, { id: 'p1' } as Pago, 'ORD1');

      expect(repo.update).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({
          estado: 'Completado',
          comprobante: 'Orden de MercadoPago N° ORD1',
        }),
      );
    });

    it('marca un pago como rechazado', async () => {
      const { servicio, manager, repo } = armar();

      await servicio.rechazar(manager, { id: 'p1' } as Pago);

      expect(repo.update).toHaveBeenCalledWith('p1', { estado: 'Rechazado' });
    });

    it('busca los pagos que siguen pendientes', async () => {
      const { servicio, repo } = armar();

      await servicio.pendientesDelPedido('pe1');
      await servicio.pendientesDeConfirmarAntesDe(new Date(), 5);

      expect(repo.find).toHaveBeenLastCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });

    it('no borra los pagos de un pedido si alguno se cobró', async () => {
      const { servicio, manager, repo } = armar();
      repo.find.mockResolvedValue([{ id: 'p1', estado: 'Completado' }]);

      await expect(
        servicio.eliminarSinCompletarDelPedido(manager, 'pe1'),
      ).resolves.toBe(false);
      expect(repo.delete).not.toHaveBeenCalled();
    });

    it('borra los intentos sin completar, si los hay', async () => {
      const { servicio, manager, repo } = armar();

      await expect(
        servicio.eliminarSinCompletarDelPedido(manager, 'pe1'),
      ).resolves.toBe(true);
      expect(repo.delete).not.toHaveBeenCalled();

      repo.find.mockResolvedValue([{ id: 'p1', estado: 'Rechazado' }]);
      await servicio.eliminarSinCompletarDelPedido(manager, 'pe1');
      expect(repo.delete).toHaveBeenCalledWith(['p1']);
    });
  });
});
