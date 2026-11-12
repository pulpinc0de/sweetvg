import {
  EstadoPago,
  type Pago,
} from '../../punto-venta/pagos/entities/pago.entity';
import { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import {
  EstadoDePago,
  calcularEstadoDePago,
  calcularFechaLimiteCancelacion,
  calcularMontoAbonado,
  calcularSaldoPendiente,
} from './pedidos.calculos';

const acreditada = new Date('2026-11-10T15:00:00.000Z');
const pago = (monto: number, estado: EstadoPago): Pago =>
  ({ monto, estado }) as Pago;

describe('calcularFechaLimiteCancelacion', () => {
  it('solo torta: 24 horas desde la acreditación', () => {
    expect(
      calcularFechaLimiteCancelacion(TipoPedido.Torta, acreditada),
    ).toEqual(new Date('2026-11-11T15:00:00.000Z'));
  });

  it('solo mesa dulce: 4 días', () => {
    expect(
      calcularFechaLimiteCancelacion(TipoPedido.MesaDulce, acreditada),
    ).toEqual(new Date('2026-11-14T15:00:00.000Z'));
  });

  it('torta con mesa dulce: 7 días', () => {
    expect(
      calcularFechaLimiteCancelacion(TipoPedido.TortaConMesaDulce, acreditada),
    ).toEqual(new Date('2026-11-17T15:00:00.000Z'));
  });

  it('sin seña acreditada no hay fecha límite', () => {
    expect(calcularFechaLimiteCancelacion(TipoPedido.Torta, null)).toBeNull();
  });
});

describe('montos del pedido', () => {
  it('lo abonado suma solo los pagos completados', () => {
    const pagos = [
      pago(5000, EstadoPago.Completado),
      pago(3000, EstadoPago.PendienteConfirmacion),
      pago(2000, EstadoPago.Rechazado),
    ];
    expect(calcularMontoAbonado(pagos)).toBe(5000);
  });

  it('el saldo es el total menos lo abonado', () => {
    expect(
      calcularSaldoPendiente(10000, [pago(5000, EstadoPago.Completado)]),
    ).toBe(5000);
  });

  it('sin pagos, el saldo es el total', () => {
    expect(calcularSaldoPendiente(10000, [])).toBe(10000);
  });

  it('el saldo no es negativo', () => {
    expect(
      calcularSaldoPendiente(10000, [pago(12000, EstadoPago.Completado)]),
    ).toBe(0);
  });

  it('no se equivoca con los centavos', () => {
    expect(
      calcularSaldoPendiente(100.3, [pago(0.1, EstadoPago.Completado)]),
    ).toBe(100.2);
  });
});

describe('calcularEstadoDePago', () => {
  it('sin pagos completados: sin pagos', () => {
    expect(
      calcularEstadoDePago(10000, [
        pago(5000, EstadoPago.PendienteConfirmacion),
      ]),
    ).toBe(EstadoDePago.SinPagos);
  });

  it('con la seña pagada y saldo pendiente: seña pagada', () => {
    expect(
      calcularEstadoDePago(10000, [pago(5000, EstadoPago.Completado)]),
    ).toBe(EstadoDePago.SenaPagada);
  });

  it('con el total cubierto: pagado completo', () => {
    expect(
      calcularEstadoDePago(10000, [
        pago(5000, EstadoPago.Completado),
        pago(5000, EstadoPago.Completado),
      ]),
    ).toBe(EstadoDePago.PagadoCompleto);
  });
});
