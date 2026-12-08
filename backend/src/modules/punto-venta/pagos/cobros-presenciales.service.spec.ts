import type { DataSource } from 'typeorm';
import type { UsuarioAutenticado } from '../../../common/guards/usuario-autenticado';
import type { ClientesService } from '../../clientes/clientes.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import { CobrosPresencialesService } from './cobros-presenciales.service';
import { CobrosController } from './cobros.controller';
import type { RegistrarCobroDto } from './dto/registrar-cobro.dto';
import type { PagosService } from './pagos.service';

const AHORA = new Date('2026-11-20T10:00:00-03:00');

const pedido = (estado: string, datos: object = {}) => ({
  id: 'pe1',
  numeroPedido: 12,
  montoTotal: 1000,
  montoSena: 500,
  fechaLimiteSena: null,
  estado: { nombre: estado },
  ...datos,
});

const senaPagada = { tipo: 'Sena', monto: 500, estado: 'Completado' };
const enCurso = {
  tipo: 'Saldo',
  monto: 500,
  estado: 'PendienteConfirmacion',
};

describe('CobrosPresencialesService', () => {
  let pedidos: {
    buscarPorId: jest.Mock;
    bloquearPorId: jest.Mock;
    acreditarSena: jest.Mock;
  };
  let pagos: { delPedido: jest.Mock; registrarCobroPresencial: jest.Mock };
  let clientes: { registrarUltimaCompra: jest.Mock };
  let servicio: CobrosPresencialesService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    pedidos = {
      buscarPorId: jest.fn().mockResolvedValue(pedido('Senado')),
      bloquearPorId: jest.fn().mockResolvedValue(pedido('Senado')),
      acreditarSena: jest
        .fn()
        .mockResolvedValue({ pedido: { cliente: { id: 'c1' } } }),
    };
    pagos = {
      delPedido: jest.fn().mockResolvedValue([senaPagada]),
      registrarCobroPresencial: jest.fn(
        (_manager: unknown, datos: Record<string, unknown>) =>
          Promise.resolve({ id: 'pg1', estado: 'Completado', ...datos }),
      ),
    };
    clientes = { registrarUltimaCompra: jest.fn() };
    servicio = new CobrosPresencialesService(
      {
        transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
      } as unknown as DataSource,
      pedidos as unknown as PedidosService,
      pagos as unknown as PagosService,
      clientes as unknown as ClientesService,
    );
  });

  afterEach(() => jest.useRealTimers());

  describe('qué corresponde cobrar', () => {
    it('avisa si el pedido no existe', async () => {
      pedidos.buscarPorId.mockResolvedValue(null);

      await expect(servicio.consultar('x')).rejects.toMatchObject({
        mensaje: 'No encontramos ese pedido.',
      });
    });

    it('en un pedido señado, todo el saldo', async () => {
      await expect(servicio.consultar('pe1')).resolves.toMatchObject({
        montoAbonado: 500,
        saldoPendiente: 500,
        cobro: { tipo: 'Saldo', monto: 500 },
        motivoSinCobro: null,
      });
    });

    it('en uno pendiente de seña, la seña (también dentro del plazo)', async () => {
      pagos.delPedido.mockResolvedValue([]);
      pedidos.buscarPorId.mockResolvedValue(
        pedido('PendienteDeSena', {
          fechaLimiteSena: new Date('2026-11-21T00:00:00-03:00'),
        }),
      );

      await expect(servicio.consultar('pe1')).resolves.toMatchObject({
        cobro: { tipo: 'Sena', monto: 500 },
      });
    });

    it.each([
      ['cancelado', 'Cancelado', {}, [], 'cancelado'],
      [
        'con la seña vencida',
        'PendienteDeSena',
        { fechaLimiteSena: new Date('2026-11-19T00:00:00-03:00') },
        [],
        'Venció el plazo',
      ],
      [
        'con la seña en curso online',
        'PendienteDeSena',
        {},
        [enCurso],
        'billetera virtual en curso',
      ],
      [
        'ya pagado',
        'Senado',
        {},
        [senaPagada, { ...senaPagada, tipo: 'Saldo' }],
        'pagado por completo',
      ],
      [
        'con el saldo en curso online',
        'ListoParaEntrega',
        {},
        [senaPagada, enCurso],
        'pagando el saldo',
      ],
    ])(
      'no cobra un pedido %s',
      async (_caso, estado, datos, hechos, motivo) => {
        pedidos.buscarPorId.mockResolvedValue(pedido(estado, datos));
        pagos.delPedido.mockResolvedValue(hechos);

        const resultado = await servicio.consultar('pe1');

        expect(resultado.cobro).toBeNull();
        expect(resultado.motivoSinCobro).toContain(motivo);
      },
    );
  });

  describe('registrar', () => {
    const saldo = {
      montoACobrar: 500,
      medioPago: 'Efectivo',
      montoRecibido: 600,
    } as RegistrarCobroDto;

    it('registra el saldo en efectivo y calcula el vuelto', async () => {
      const recibo = await servicio.registrar('u1', 'pe1', saldo);

      expect(recibo).toMatchObject({
        tipo: 'Saldo',
        vuelto: 100,
        montoRecibido: 600,
        comprobante: null,
        montoAbonado: 1000,
        saldoPendiente: 0,
      });
      expect(pedidos.acreditarSena).not.toHaveBeenCalled();
    });

    it('registra la seña por transferencia: queda señado y cuenta como compra', async () => {
      pedidos.bloquearPorId.mockResolvedValue(pedido('PendienteDeSena'));
      pagos.delPedido.mockResolvedValue([]);

      const recibo = await servicio.registrar('u1', 'pe1', {
        montoACobrar: 500,
        medioPago: 'Transferencia',
        comprobante: 'OP-9',
      } as RegistrarCobroDto);

      expect(recibo).toMatchObject({
        tipo: 'Sena',
        vuelto: 0,
        montoRecibido: null,
        comprobante: 'OP-9',
        estadoPedido: 'Señado',
      });
      expect(pedidos.acreditarSena).toHaveBeenCalledWith(
        expect.anything(),
        'pe1',
        AHORA,
        'u1',
      );
      expect(clientes.registrarUltimaCompra).toHaveBeenCalledWith(
        'c1',
        '2026-11-20',
        expect.anything(),
      );
    });

    it('avisa si el pedido no existe', async () => {
      pedidos.bloquearPorId.mockResolvedValue(null);

      await expect(servicio.registrar('u1', 'x', saldo)).rejects.toMatchObject({
        mensaje: 'No encontramos ese pedido.',
      });
    });

    it('no registra nada si no hay qué cobrar', async () => {
      pedidos.bloquearPorId.mockResolvedValue(pedido('Cancelado'));

      await expect(
        servicio.registrar('u1', 'pe1', saldo),
      ).rejects.toMatchObject({
        mensaje: expect.stringContaining('cancelado'),
      });
      expect(pagos.registrarCobroPresencial).not.toHaveBeenCalled();
    });

    it.each([
      [600, 'supera el saldo'],
      [400, 'no cubre el saldo'],
    ])('rechaza un monto de %d', async (montoACobrar, mensaje) => {
      await expect(
        servicio.registrar('u1', 'pe1', { ...saldo, montoACobrar }),
      ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
    });
  });

  it('el controlador delega la consulta y el cobro de quien está conectado', async () => {
    const delegado = { consultar: jest.fn(), registrar: jest.fn() };
    const controlador = new CobrosController(
      delegado as unknown as CobrosPresencialesService,
    );
    const datos = {} as RegistrarCobroDto;

    await controlador.consultar('pe1');
    await controlador.registrar(
      { id: 'u1' } as UsuarioAutenticado,
      'pe1',
      datos,
    );

    expect(delegado.consultar).toHaveBeenCalledWith('pe1');
    expect(delegado.registrar).toHaveBeenCalledWith('u1', 'pe1', datos);
  });
});
