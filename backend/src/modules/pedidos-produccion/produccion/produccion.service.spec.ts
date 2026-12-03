import type { DataSource, EntityManager } from 'typeorm';
import { consultaSimulada } from '../../../../test/dobles/consulta';
import { instanteLocal } from '../../../common/utils/fechas';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { Pedido } from '../pedidos/entities/pedido.entity';
import { ProduccionController } from './produccion.controller';
import { ProduccionService } from './produccion.service';

const AHORA = instanteLocal('2026-11-20', '10:00');
const RETIRO = instanteLocal('2026-12-01', '09:00');

describe('ProduccionService', () => {
  let repo: Record<string, jest.Mock>;
  let manager: EntityManager;
  let servicio: ProduccionService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    repo = {
      create: jest.fn((d: object) => d),
      save: jest.fn((d: object) => Promise.resolve(d)),
      delete: jest.fn(),
      update: jest.fn(),
      findOne: jest.fn().mockResolvedValue(null),
      createQueryBuilder: jest.fn(),
    };
    manager = { getRepository: () => repo } as unknown as EntityManager;
    const configuracion = {
      obtener: jest.fn().mockResolvedValue({ horasTrabajoPorDia: 4 }),
      horariosDeAtencion: jest
        .fn()
        .mockResolvedValue(
          [1, 2, 3, 4, 5, 6].map((diaSemana) => ({ diaSemana })),
        ),
      periodosNoLaborablesDesde: jest.fn().mockResolvedValue([]),
    };
    servicio = new ProduccionService(
      {
        transaction: (trabajo: (m: EntityManager) => unknown) =>
          trabajo(manager),
      } as unknown as DataSource,
      configuracion as unknown as ConfiguracionService,
    );
  });

  afterEach(() => jest.useRealTimers());

  const pedido = (estimacion: object | null) =>
    ({
      id: 'pe1',
      fechaEntregaComprometida: RETIRO,
      estimacion,
    }) as unknown as Pedido;

  it('crea la orden con los días según las horas de la torta', async () => {
    const orden = await servicio.crearOrden(
      manager,
      pedido({ horasManoObra: 8 }),
      AHORA,
    );

    expect(orden).toMatchObject({
      tiempoEstimadoDias: 2,
      ajusteManual: 0,
      pedido: { id: 'pe1' },
    });
    expect(orden.fechaInicioSugerida < '2026-12-01').toBe(true);
  });

  it('sin estimación, la orden es de un día', async () => {
    await expect(
      servicio.crearOrden(manager, pedido(null), AHORA),
    ).resolves.toMatchObject({ tiempoEstimadoDias: 1 });
  });

  it('elimina la orden y cambia su estado', async () => {
    await servicio.eliminarOrden(manager, 'pe1');
    await servicio.cambiarEstadoOrden(manager, 'pe1', 'Lista');

    expect(repo.delete).toHaveBeenCalledWith({ pedido: { id: 'pe1' } });
    expect(repo.update).toHaveBeenCalledWith(
      { pedido: { id: 'pe1' } },
      { estado: 'Lista' },
    );
  });

  it('reprograma el inicio solo si hay orden', async () => {
    await servicio.reprogramar(manager, 'pe1', RETIRO, AHORA);
    expect(repo.update).not.toHaveBeenCalled();

    repo.findOne.mockResolvedValue({
      id: 'o1',
      tiempoEstimadoDias: 2,
      ajusteManual: -5,
    });
    await servicio.reprogramar(manager, 'pe1', RETIRO, AHORA);
    expect(repo.update).toHaveBeenCalledWith('o1', {
      fechaInicioSugerida: expect.any(String),
    });
  });

  describe('ajustar', () => {
    const orden = (datos: object = {}) => ({
      id: 'o1',
      estado: 'Pendiente',
      tiempoEstimadoDias: 2,
      ajusteManual: 0,
      pedido: { fechaEntregaComprometida: RETIRO },
      ...datos,
    });
    const devolver = (valor: object | null) =>
      repo.createQueryBuilder.mockReturnValue(
        consultaSimulada({ getOne: valor }).builder,
      );

    it('guarda el ajuste y recalcula el inicio', async () => {
      devolver(orden());

      await expect(servicio.ajustar('o1', 1)).resolves.toMatchObject({
        ajusteManual: 1,
        fechaInicioSugerida: expect.any(String),
      });
      expect(repo.update).toHaveBeenCalled();
    });

    it.each([
      [null, 0, 'No encontramos esa orden'],
      [orden({ estado: 'Lista' }), 0, 'ya empezó'],
      [orden(), -2, 'Podés restar hasta 1.'],
    ])('rechaza el ajuste de %j', async (valor, ajuste, mensaje) => {
      devolver(valor);

      await expect(servicio.ajustar('o1', ajuste)).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });
  });

  it('el controlador informa el total de días ya ajustado', async () => {
    const ajustar = jest.fn().mockResolvedValue({
      id: 'o1',
      ajusteManual: 1,
      tiempoEstimadoDias: 2,
      fechaInicioSugerida: '2026-11-28',
    });
    const controlador = new ProduccionController({
      ajustar,
    } as unknown as ProduccionService);

    await expect(
      controlador.ajustar('o1', { ajusteManual: 1 }),
    ).resolves.toEqual({
      id: 'o1',
      ajusteManual: 1,
      tiempoEstimadoDias: 3,
      fechaInicioSugerida: '2026-11-28',
    });
  });
});
