import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import {
  camposModificables,
  motivoParaNoCancelar,
  motivoParaNoAvanzar,
  motivoParaNoModificar,
  siguienteEstado,
} from './pedidos.reglas';

const HORA = 3_600_000;
const ahora = new Date('2026-11-12T12:00:00Z');
const haceHoras = (horas: number) => new Date(ahora.getTime() - horas * HORA);

describe('reglas de los pedidos', () => {
  it('señado se puede cambiar todo; en producción, solo la temática y las notas', () => {
    expect(camposModificables(NombreEstadoPedido.Senado)).toEqual([
      'fechaRetiro',
      'tematica',
      'dedicatoria',
      'notasProduccion',
    ]);
    expect(camposModificables(NombreEstadoPedido.EnProduccion)).toEqual([
      'tematica',
      'notasProduccion',
    ]);
    expect(camposModificables(NombreEstadoPedido.ListoParaEntrega)).toEqual([]);
  });

  it('explica por qué no se puede modificar', () => {
    expect(motivoParaNoModificar(NombreEstadoPedido.Senado)).toBeNull();
    expect(motivoParaNoModificar(NombreEstadoPedido.Entregado)).toBe(
      'El pedido ya fue entregado.',
    );
  });

  describe('cancelación por el negocio', () => {
    /** Un pedido señado hace `horas`, con el plazo de cancelación que guardó al crearse. */
    const senado = (plazoCancelacionHoras: number, horas: number) => ({
      estado: NombreEstadoPedido.Senado,
      plazoCancelacionHoras,
      fechaAcreditacionSena: haceHoras(horas),
    });

    it('se cancela dentro del plazo que guardó el pedido, contado desde la seña', () => {
      expect(motivoParaNoCancelar(senado(24, 23), ahora)).toBeNull();
      expect(motivoParaNoCancelar(senado(24, 24), ahora)).toMatch(
        /plazo para cancelar/,
      );
    });

    it('un plazo de 7 días permite cancelar al sexto día, no al séptimo', () => {
      expect(motivoParaNoCancelar(senado(7 * 24, 6 * 24), ahora)).toBeNull();
      expect(
        motivoParaNoCancelar(senado(7 * 24, 7 * 24), ahora),
      ).not.toBeNull();
    });

    it('en producción o después no se cancela', () => {
      expect(
        motivoParaNoCancelar(
          {
            estado: NombreEstadoPedido.EnProduccion,
            plazoCancelacionHoras: 24,
            fechaAcreditacionSena: ahora,
          },
          ahora,
        ),
      ).toBe(
        'Este pedido ya se encuentra en producción y no puede cancelarse.',
      );
    });
  });

  it('los estados avanzan de a uno y en orden', () => {
    const recorrido: string[] = [];
    let estado: NombreEstadoPedido | undefined = NombreEstadoPedido.Senado;
    while (estado) {
      recorrido.push(estado);
      estado = siguienteEstado(estado)?.estado;
    }
    expect(recorrido).toEqual([
      'Senado',
      'EnProduccion',
      'ListoParaEntrega',
      'Entregado',
    ]);
    expect(siguienteEstado(NombreEstadoPedido.PendienteDeSena)).toBeNull();
  });
});

describe('motivos para cada estado', () => {
  const cancelar = (estado: NombreEstadoPedido) =>
    motivoParaNoCancelar(
      { estado, plazoCancelacionHoras: 24, fechaAcreditacionSena: null },
      ahora,
    );

  it.each([
    ['PendienteDeSena', 'espera la seña'],
    ['ListoParaEntrega', 'en producción'],
    ['Entregado', 'ya fue entregado'],
    ['Cancelado', 'ya está cancelado'],
  ] as const)('no se cancela uno %s', (estado, texto) => {
    expect(cancelar(estado)).toContain(texto);
  });

  it.each([
    ['PendienteDeSena', 'espera la seña'],
    ['Entregado', 'ya fue entregado'],
    ['Cancelado', 'está cancelado'],
  ] as const)('ni se modifica ni avanza uno %s', (estado, texto) => {
    expect(motivoParaNoModificar(estado)).toContain(texto);
    expect(motivoParaNoAvanzar(estado)).toContain(texto);
  });
});
