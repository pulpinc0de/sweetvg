import type { EntityManager, Repository } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { EstadoLote } from './entities/lote-insumo.entity';
import {
  EstadoReserva,
  type ReservaInsumo,
} from './entities/reserva-insumo.entity';
import type { InsumosService } from './insumos.service';
import type { LotesService } from './lotes.service';
import { ReservasInsumoService } from './reservas-insumo.service';

const lote = (id: string, datos: object = {}) => ({
  id,
  cantidadRestante: 5,
  fechaVencimiento: null as string | null,
  estado: EstadoLote.Vigente,
  insumo: { id: 'i1', nombre: 'Harina', unidadMedida: { sigla: 'kg' } },
  ...datos,
});

describe('ReservasInsumoService', () => {
  let interno: Record<string, jest.Mock>;
  let reservas: Record<string, jest.Mock | object>;
  let lotes: Record<string, jest.Mock>;
  let insumos: { listarPorIds: jest.Mock };
  let reservado: unknown[];
  let manager: EntityManager;
  let servicio: ReservasInsumoService;

  beforeEach(() => {
    reservado = [];
    interno = {
      createQueryBuilder: jest.fn(
        () => consultaSimulada({ getRawMany: reservado }).builder,
      ),
      save: jest.fn(),
      update: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    };
    manager = { getRepository: () => interno } as unknown as EntityManager;
    reservas = {
      manager,
      createQueryBuilder: jest.fn(
        () => consultaSimulada({ getRawMany: reservado }).builder,
      ),
      find: jest.fn().mockResolvedValue([]),
      existsBy: jest.fn().mockResolvedValue(true),
    };
    lotes = {
      vigentesParaConsumir: jest.fn().mockResolvedValue([lote('l1')]),
      bloquearLote: jest.fn(),
      registrarMovimiento: jest.fn(),
      actualizarLote: jest.fn(),
    };
    insumos = {
      listarPorIds: jest
        .fn()
        .mockResolvedValue([
          { id: 'i1', nombre: 'Harina', unidadMedida: { sigla: 'kg' } },
        ]),
    };
    servicio = new ReservasInsumoService(
      reservas as unknown as Repository<ReservaInsumo>,
      lotes as unknown as LotesService,
      insumos as unknown as InsumosService,
    );
  });

  describe('lo reservado', () => {
    it('sin identificadores no consulta', async () => {
      await expect(servicio.reservadoPorLote([])).resolves.toEqual(new Map());
      await expect(servicio.reservadoPorInsumo([])).resolves.toEqual(new Map());
      await expect(servicio.reservadoPorPedido([])).resolves.toEqual(new Map());
    });

    it('suma por lote y por insumo', async () => {
      reservado.push({ loteId: 'l1', insumoId: 'i1', total: '1.500' });

      await expect(servicio.reservadoPorLote(['l1'])).resolves.toEqual(
        new Map([['l1', 1.5]]),
      );
      await expect(servicio.reservadoPorInsumo(['i1'])).resolves.toEqual(
        new Map([['i1', 1.5]]),
      );
    });

    it('agrupa por pedido y por insumo', async () => {
      reservado.push(
        { pedidoId: 'p1', insumoId: 'i1', total: '1' },
        { pedidoId: 'p1', insumoId: 'i2', total: '2' },
      );

      await expect(servicio.reservadoPorPedido(['p1'])).resolves.toEqual(
        new Map([
          [
            'p1',
            new Map([
              ['i1', 1],
              ['i2', 2],
            ]),
          ],
        ]),
      );
    });

    it('valúa lo que consumió cada pedido', async () => {
      reservado.push({ pedidoId: 'p1', insumoId: 'i1', costo: '250.5' });

      await expect(servicio.consumidoPorPedidos([])).resolves.toEqual(
        new Map(),
      );
      await expect(servicio.consumidoPorPedidos(['p1'])).resolves.toEqual(
        new Map([['p1', [{ insumoId: 'i1', costo: 250.5 }]]]),
      );
    });

    it('lo libre es el saldo menos lo reservado, nunca negativo', async () => {
      lotes.vigentesParaConsumir.mockResolvedValue([lote('l1'), lote('l2')]);
      reservado.push({ loteId: 'l1', total: '9' });

      const libres = await servicio.libresParaConsumir(manager, 'i1', 'hoy');

      expect(libres.map((l) => l.libre)).toEqual([0, 5]);
      expect(ReservasInsumoService.totalLibre(libres)).toBe(5);
    });
  });

  describe('reservar', () => {
    const reservar = (cantidad: number, parcial = false) =>
      servicio.reservar(
        manager,
        'p1',
        [
          { insumoId: 'i1', cantidad },
          { insumoId: 'i2', cantidad: 0 },
        ],
        '2026-12-10',
        parcial,
      );
    const tomados = () =>
      (interno.save.mock.calls[0][0] as { lote: { id: string } }[]).map(
        (r) => r.lote.id,
      );

    it('usa primero los lotes que llegan vigentes al retiro', async () => {
      lotes.vigentesParaConsumir.mockResolvedValue([
        lote('antes', { fechaVencimiento: '2026-12-01' }),
        lote('vacio', { cantidadRestante: 0 }),
        lote('despues', { fechaVencimiento: '2026-12-20' }),
        lote('sin-vencimiento'),
      ]);

      await expect(reservar(11)).resolves.toEqual([]);

      expect(tomados()).toEqual(['despues', 'sin-vencimiento', 'antes']);
    });

    it('deja de reservar en cuanto alcanza', async () => {
      lotes.vigentesParaConsumir.mockResolvedValue([lote('l1'), lote('l2')]);

      await reservar(2);

      expect(tomados()).toEqual(['l1']);
    });

    it('si no alcanza, no reserva nada y dice qué falta', async () => {
      await expect(reservar(8)).rejects.toMatchObject({
        mensaje: expect.stringContaining('Faltan: 3 kg de Harina'),
      });
      expect(interno.save).not.toHaveBeenCalled();
    });

    it('en parcial reserva lo que hay y devuelve el faltante', async () => {
      await expect(reservar(8, true)).resolves.toEqual([
        {
          insumoId: 'i1',
          nombre: 'Harina',
          unidad: 'kg',
          cantidad: 3,
        },
      ]);
      expect(interno.save).toHaveBeenCalled();
    });

    it('un insumo desconocido y sin lotes queda como faltante', async () => {
      insumos.listarPorIds.mockResolvedValue([]);
      lotes.vigentesParaConsumir.mockResolvedValue([]);

      await expect(reservar(1, true)).resolves.toEqual([
        { insumoId: 'i1', nombre: 'Insumo', unidad: '', cantidad: 1 },
      ]);
      expect(interno.save).not.toHaveBeenCalled();
    });
  });

  it('libera y elimina las reservas de un pedido', async () => {
    const consulta = consultaSimulada();
    interno.createQueryBuilder.mockReturnValue(consulta.builder);

    await servicio.liberar(manager, 'p1');
    await servicio.eliminarDelPedido(manager, 'p1');

    expect(interno.update).toHaveBeenCalledWith(expect.anything(), {
      estado: EstadoReserva.Liberada,
    });
    expect(consulta.textos()).toContain('"pedidoId" = :pedidoId');
  });

  describe('al entrar en producción', () => {
    const consumir = async (loteReal: object | null, cantidad = 2) => {
      interno.find.mockResolvedValue([
        { id: 'r1', cantidad, lote: { id: 'l1' } },
      ]);
      lotes.bloquearLote.mockResolvedValue(loteReal);
      await servicio.consumir(manager, 'p1', 'u1', 'Pedido N° 1');
    };

    it.each([
      [lote('l1'), 3, EstadoLote.Vigente],
      [lote('l1', { cantidadRestante: 2 }), 0, EstadoLote.Agotado],
      [
        lote('l1', { cantidadRestante: 2, estado: EstadoLote.Vencido }),
        0,
        EstadoLote.Vencido,
      ],
    ])('descuenta del lote %#', async (real, restante, estado) => {
      await consumir(real);

      expect(lotes.actualizarLote).toHaveBeenCalledWith(manager, 'l1', {
        cantidadRestante: restante,
        estado,
      });
      expect(interno.update).toHaveBeenCalledWith('r1', {
        estado: EstadoReserva.Consumida,
      });
    });

    it.each([
      ['el lote ya no está', null],
      ['no le queda saldo', lote('l1', { cantidadRestante: 0 })],
    ])('si %s, solo marca la reserva', async (_caso, real) => {
      await consumir(real);

      expect(lotes.registrarMovimiento).not.toHaveBeenCalled();
      expect(interno.update).toHaveBeenCalled();
    });
  });

  describe('reubicar', () => {
    it('sin lotes no hace nada', async () => {
      await servicio.reubicarDeLotes(manager, []);

      expect(interno.find).not.toHaveBeenCalled();
    });

    it('libera la reserva y la vuelve a pedir en otro lote', async () => {
      interno.find.mockResolvedValue([
        {
          id: 'r1',
          cantidad: 2,
          lote: { insumo: { id: 'i1' } },
          pedido: {
            id: 'p1',
            fechaEntregaComprometida: new Date('2026-12-10T12:00:00Z'),
          },
        },
      ]);

      await servicio.reubicarDeLotes(manager, ['viejo']);

      expect(interno.update).toHaveBeenCalledWith('r1', {
        estado: EstadoReserva.Liberada,
      });
      expect(interno.save).toHaveBeenCalled();
    });
  });

  it('muestra las reservas de un pedido y si tiene alguna', async () => {
    (reservas.find as jest.Mock).mockResolvedValue([
      {
        cantidad: 2,
        estado: EstadoReserva.Activa,
        lote: lote('l1', { fechaVencimiento: '2026-12-20' }),
      },
    ]);

    await expect(servicio.delPedido('p1')).resolves.toEqual([
      {
        insumoId: 'i1',
        insumo: 'Harina',
        unidad: 'kg',
        cantidad: 2,
        estado: EstadoReserva.Activa,
        venceElLote: '2026-12-20',
      },
    ]);
    await expect(servicio.tieneReservas('p1')).resolves.toBe(true);
  });
});
