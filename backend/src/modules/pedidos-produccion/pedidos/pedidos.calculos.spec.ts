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
  describirPreparacion,
  plazoCancelacionHorasDe,
  textoDePlazo,
} from './pedidos.calculos';

const acreditada = new Date('2026-11-10T15:00:00.000Z');
const pago = (monto: number, estado: EstadoPago): Pago =>
  ({ monto, estado }) as Pago;

describe('plazo de cancelación', () => {
  const config = {
    plazoCancelacionTortaHoras: 24,
    plazoCancelacionMesaDulceDias: 4,
    plazoCancelacionTortaMesaDulceDias: 7,
  };

  it('sale de los parámetros según el tipo, siempre en horas', () => {
    expect(plazoCancelacionHorasDe(TipoPedido.Torta, config)).toBe(24);
    expect(plazoCancelacionHorasDe(TipoPedido.MesaDulce, config)).toBe(96);
    expect(plazoCancelacionHorasDe(TipoPedido.TortaConMesaDulce, config)).toBe(
      168,
    );
  });

  it('la fecha límite suma el plazo guardado a la acreditación de la seña', () => {
    expect(calcularFechaLimiteCancelacion(24, acreditada)).toEqual(
      new Date('2026-11-11T15:00:00.000Z'),
    );
    expect(calcularFechaLimiteCancelacion(96, acreditada)).toEqual(
      new Date('2026-11-14T15:00:00.000Z'),
    );
    expect(calcularFechaLimiteCancelacion(36, acreditada)).toEqual(
      new Date('2026-11-12T03:00:00.000Z'),
    );
  });

  it('sin seña acreditada no hay fecha límite', () => {
    expect(calcularFechaLimiteCancelacion(24, null)).toBeNull();
  });

  it('en palabras: días si son días enteros de más de uno; si no, horas', () => {
    expect(textoDePlazo(24)).toBe('24 horas');
    expect(textoDePlazo(36)).toBe('36 horas');
    expect(textoDePlazo(96)).toBe('4 días');
    expect(textoDePlazo(1)).toBe('1 hora');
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

describe('describirPreparacion', () => {
  const describir = (pesos: number[], cantidades: number[]) =>
    describirPreparacion({
      pisos: pesos.map((pesoKg) => ({ pesoKg })),
      detalles: cantidades.map((cantidad) => ({ cantidad })),
    } as never);

  it.each([
    [[2.5], [], 'Torta de 1 piso, 2.5 kg'],
    [[2, 1], [6, 12], 'Torta de 2 pisos, 3 kg · 18 u. de mesa dulce'],
    [[], [6], '6 u. de mesa dulce'],
  ])('con pisos %j y mesa dulce %j', (pesos, cantidades, texto) => {
    expect(describir(pesos, cantidades)).toBe(texto);
  });
});
