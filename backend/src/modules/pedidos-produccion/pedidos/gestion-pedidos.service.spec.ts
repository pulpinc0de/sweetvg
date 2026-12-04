import type { DataSource } from 'typeorm';
import { instanteLocal } from '../../../common/utils/fechas';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { ProduccionService } from '../produccion/produccion.service';
import type { AvisoPedidoListoService } from './aviso-pedido-listo.service';
import type { ModificarPedidoDto } from './dto/modificar-pedido.dto';
import { GestionPedidosService } from './gestion-pedidos.service';
import type { PedidosService } from './pedidos.service';

/** Viernes 20/11/2026. El negocio atiende de lunes a sábado. */
const AHORA = instanteLocal('2026-11-20', '10:00');
const RETIRO = instanteLocal('2026-12-01', '09:00');

const pedido = (estado: string, datos: object = {}) => ({
  id: 'pe1',
  estado: { nombre: estado },
  tipoPedido: 'Torta',
  fechaEntregaComprometida: RETIRO,
  tematica: null,
  dedicatoria: null,
  notasProduccion: null,
  plazoCancelacionHoras: 24,
  fechaAcreditacionSena: instanteLocal('2026-11-20', '09:00'),
  ...datos,
});

describe('GestionPedidosService', () => {
  let pedidos: Record<string, jest.Mock>;
  let produccion: Record<string, jest.Mock>;
  let aviso: { avisar: jest.Mock };
  let servicio: GestionPedidosService;
  let horarios: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    pedidos = {
      bloquearPorId: jest.fn().mockResolvedValue(pedido('Senado')),
      actualizarDatos: jest.fn(),
      cambiarEstado: jest.fn(),
      saldoPendiente: jest.fn().mockResolvedValue(0),
    };
    produccion = {
      reprogramar: jest.fn(),
      eliminarOrden: jest.fn(),
      cambiarEstadoOrden: jest.fn(),
    };
    aviso = { avisar: jest.fn() };
    const configuracion = {
      obtener: jest.fn().mockResolvedValue({
        anticipacionMinimaTortaDias: 4,
        anticipacionMaximaDias: 30,
      }),
      horariosDeAtencion: (horarios = jest.fn().mockResolvedValue(
        [1, 2, 3, 4, 5, 6].map((diaSemana) => ({
          diaSemana,
          horaDesde: '08:00',
          horaHasta: '12:00',
        })),
      )),
      periodosNoLaborablesDesde: jest.fn().mockResolvedValue([]),
    };
    servicio = new GestionPedidosService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      pedidos as unknown as PedidosService,
      produccion as unknown as ProduccionService,
      configuracion as unknown as ConfiguracionService,
      aviso as unknown as AvisoPedidoListoService,
    );
  });

  afterEach(() => jest.useRealTimers());

  const modificar = (cambios: Partial<ModificarPedidoDto>) =>
    servicio.modificar('pe1', {
      estadoVisto: 'Senado',
      ...cambios,
    } as ModificarPedidoDto);

  describe('modificar', () => {
    it('cambia la fecha de retiro, los textos y reprograma la orden', async () => {
      await modificar({
        fecha: '2026-12-02',
        hora: '10:00',
        tematica: 'flores',
        dedicatoria: 'Feliz día',
        notasProduccion: 'sin nueces',
      });

      const nueva = instanteLocal('2026-12-02', '10:00');
      expect(pedidos.actualizarDatos).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        {
          fechaEntregaComprometida: nueva,
          tematica: 'flores',
          dedicatoria: 'Feliz día',
          notasProduccion: 'sin nueces',
        },
      );
      expect(produccion.reprogramar).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        nueva,
        AHORA,
      );
    });

    it('un texto vacío lo borra; lo que no cambió no se guarda', async () => {
      pedidos.bloquearPorId.mockResolvedValue(
        pedido('Senado', { tematica: 'flores', dedicatoria: 'x' }),
      );

      await modificar({
        fecha: '2026-12-01',
        hora: '09:00',
        tematica: 'flores',
        dedicatoria: '',
      });

      expect(pedidos.actualizarDatos).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        { dedicatoria: null },
      );
      expect(produccion.reprogramar).not.toHaveBeenCalled();
    });

    it('avisa si no hay cambios', async () => {
      await expect(modificar({})).rejects.toMatchObject({
        mensaje: 'No hay cambios para guardar.',
      });
    });

    it('en producción la fecha y la dedicatoria ya no se cambian', async () => {
      pedidos.bloquearPorId.mockResolvedValue(pedido('EnProduccion'));
      const enProduccion = { estadoVisto: 'EnProduccion' as const };

      await expect(
        modificar({ ...enProduccion, fecha: '2026-12-02', hora: '10:00' }),
      ).rejects.toMatchObject({ campo: 'fecha' });
      await expect(
        modificar({ ...enProduccion, dedicatoria: 'x' }),
      ).rejects.toMatchObject({ campo: 'dedicatoria' });
    });

    it('una mesa dulce sola no lleva dedicatoria', async () => {
      pedidos.bloquearPorId.mockResolvedValue(
        pedido('Senado', { tipoPedido: 'MesaDulce' }),
      );

      await expect(modificar({ dedicatoria: 'x' })).rejects.toMatchObject({
        mensaje: 'Un pedido de solo mesa dulce no lleva dedicatoria.',
      });
    });

    it.each([
      [null, 'No encontramos ese pedido.'],
      [pedido('EnProduccion'), 'cambió de estado'],
    ])('no modifica %j', async (encontrado, mensaje) => {
      pedidos.bloquearPorId.mockResolvedValue(encontrado);

      await expect(modificar({ tematica: 'x' })).rejects.toMatchObject({
        mensaje: expect.stringContaining(mensaje),
      });
    });

    it('no modifica un pedido ya listo', async () => {
      pedidos.bloquearPorId.mockResolvedValue(pedido('ListoParaEntrega'));

      await expect(
        modificar({ estadoVisto: 'ListoParaEntrega', tematica: 'x' }),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('ya está listo'),
      });
    });

    it.each([
      ['2026-11-21', '09:00', 'fecha', 'anticipación requerido'],
      ['2027-03-01', '09:00', 'fecha', ''],
      ['2026-11-29', '09:00', 'fecha', 'no se atiende'],
      ['2026-12-02', '15:00', 'hora', 'horario de atención'],
    ])(
      'rechaza retirar el %s a las %s',
      async (fecha, hora, campo, mensaje) => {
        await expect(modificar({ fecha, hora })).rejects.toMatchObject({
          campo,
          mensaje: expect.stringContaining(mensaje),
        });
      },
    );
  });

  it('sin ningún día disponible no sugiere una próxima fecha', async () => {
    horarios.mockResolvedValue([]);

    await expect(
      modificar({ fecha: '2026-11-21', hora: '09:00' }),
    ).rejects.toMatchObject({
      mensaje: expect.not.stringContaining('próxima fecha'),
    });
  });

  describe('cancelar', () => {
    const datos = { estadoVisto: 'Senado' as const, motivo: 'lo pidió' };

    it('cancela dentro del plazo y quita la orden', async () => {
      await servicio.cancelar('u1', 'pe1', datos);

      expect(pedidos.cambiarEstado).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        'Cancelado',
        'u1',
        AHORA,
        { motivoCancelacion: 'lo pidió' },
      );
      expect(produccion.eliminarOrden).toHaveBeenCalled();
    });

    it('no cancela pasado el plazo', async () => {
      pedidos.bloquearPorId.mockResolvedValue(
        pedido('Senado', {
          fechaAcreditacionSena: instanteLocal('2026-11-01', '09:00'),
        }),
      );

      await expect(servicio.cancelar('u1', 'pe1', datos)).rejects.toMatchObject(
        {
          mensaje: expect.stringContaining('ha vencido'),
        },
      );
      expect(pedidos.cambiarEstado).not.toHaveBeenCalled();
    });
  });

  describe('avanzar', () => {
    const avanzar = (estado: string) => {
      pedidos.bloquearPorId.mockResolvedValue(pedido(estado));
      return servicio.avanzar('u1', 'pe1', {
        estadoVisto: estado as never,
      });
    };

    it('al iniciar la producción, la orden acompaña', async () => {
      await avanzar('Senado');

      expect(produccion.cambiarEstadoOrden).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        'EnProduccion',
      );
      expect(aviso.avisar).not.toHaveBeenCalled();
    });

    it('al quedar listo avisa al cliente', async () => {
      await avanzar('EnProduccion');

      expect(produccion.cambiarEstadoOrden).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        'Lista',
      );
      expect(aviso.avisar).toHaveBeenCalledWith('pe1');
    });

    it('entrega un pedido pagado, sin tocar la orden', async () => {
      await avanzar('ListoParaEntrega');

      expect(pedidos.cambiarEstado).toHaveBeenCalled();
      expect(produccion.cambiarEstadoOrden).not.toHaveBeenCalled();
    });

    it('no entrega con saldo pendiente', async () => {
      pedidos.saldoPendiente.mockResolvedValue(500);

      await expect(avanzar('ListoParaEntrega')).rejects.toMatchObject({
        mensaje: expect.stringContaining('saldo pendiente'),
      });
      expect(pedidos.cambiarEstado).not.toHaveBeenCalled();
    });

    it('un pedido terminado no avanza', async () => {
      await expect(avanzar('Entregado')).rejects.toMatchObject({
        mensaje: 'El pedido ya fue entregado.',
      });
    });
  });
});
