import type { Repository } from 'typeorm';
import { instanteLocal } from '../../../common/utils/fechas';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import { AgendaInicioService } from './agenda-inicio.service';
import type { ConsultaPedidosService } from './consulta-pedidos.service';
import type { Pedido } from './entities/pedido.entity';

/** Viernes 20/11/2026: los siete días van hasta el jueves 26; la semana empieza el lunes 16. */
const AHORA = instanteLocal('2026-11-20', '10:00');

const persona = { nombre: 'María', apellido: 'Sosa' };

describe('AgendaInicioService', () => {
  const pedidos = { find: jest.fn() };
  const consulta = { cargaDeLaSemana: jest.fn() };
  const ventas = { pendientesDeRetiroEntre: jest.fn() };
  const configuracion = {
    obtener: jest.fn(),
    periodosNoLaborablesDesde: jest.fn(),
  };
  const servicio = new AgendaInicioService(
    pedidos as unknown as Repository<Pedido>,
    consulta as unknown as ConsultaPedidosService,
    ventas as unknown as VentasService,
    configuracion as unknown as ConfiguracionService,
  );

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    configuracion.obtener.mockResolvedValue({
      capacidadMaxSemanal: 10,
      porcentajeAlertaCapacidad: 80,
    });
    configuracion.periodosNoLaborablesDesde.mockResolvedValue([
      { fechaDesde: '2026-11-23', fechaHasta: '2026-11-24', motivo: 'Feriado' },
    ]);
    consulta.cargaDeLaSemana.mockImplementation((desde: string) =>
      Promise.resolve({ desde }),
    );
  });

  afterEach(() => jest.useRealTimers());

  it('junta pedidos y compras online por día y ordenados por hora', async () => {
    pedidos.find.mockResolvedValue([
      {
        id: 'pe1',
        numeroPedido: 7,
        tipoPedido: 'Torta',
        estado: { nombre: 'Senado' },
        cliente: { persona },
        fechaEntregaComprometida: instanteLocal('2026-11-21', '11:00'),
      },
    ]);
    ventas.pendientesDeRetiroEntre.mockResolvedValue([
      {
        id: 'v1',
        numeroVenta: 41,
        cliente: { persona },
        fechaHoraRetiro: instanteLocal('2026-11-21', '09:05'),
      },
      {
        id: 'v2',
        numeroVenta: 42,
        cliente: null,
        fechaHoraRetiro: instanteLocal('2026-11-20', '18:00'),
      },
    ]);

    const agenda = await servicio.obtener();

    expect(agenda.dias.map((d) => d.fecha)).toEqual([
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
    ]);
    expect(agenda.dias[0].retiros).toEqual([
      expect.objectContaining({ id: 'v2', cliente: 'Consumidor final' }),
    ]);
    expect(agenda.dias[1].retiros.map((r) => [r.tipo, r.hora])).toEqual([
      ['CompraOnline', '09:05'],
      ['Pedido', '11:00'],
    ]);
    expect(agenda.dias.map((d) => d.noLaborable)).toEqual([
      null,
      null,
      null,
      'Feriado',
      'Feriado',
      null,
      null,
    ]);
  });

  it('devuelve la carga de cuatro semanas y desde cuántos pedidos avisar', async () => {
    pedidos.find.mockResolvedValue([]);
    ventas.pendientesDeRetiroEntre.mockResolvedValue([]);

    const agenda = await servicio.obtener();

    expect(agenda.semanas.map((s) => s.desde)).toEqual([
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
      '2026-12-07',
    ]);
    expect(agenda.umbralAlerta).toBe(8);
  });
});
