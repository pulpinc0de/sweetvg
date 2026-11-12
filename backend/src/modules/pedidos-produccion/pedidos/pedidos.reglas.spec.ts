import { TipoPedido } from '../solicitudes-negocio/entities/solicitud-pedido-online.entity';
import { NombreEstadoPedido } from './entities/estado-pedido.entity';
import {
  camposModificables,
  motivoParaNoCancelar,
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
    const senado = (tipo: TipoPedido, horas: number) => ({
      estado: NombreEstadoPedido.Senado,
      tipoPedido: tipo,
      fechaAcreditacionSena: haceHoras(horas),
    });

    it('una torta se cancela dentro de las 24 horas de acreditada la seña', () => {
      expect(
        motivoParaNoCancelar(senado(TipoPedido.Torta, 23), ahora),
      ).toBeNull();
      expect(motivoParaNoCancelar(senado(TipoPedido.Torta, 24), ahora)).toMatch(
        /plazo para cancelar/,
      );
    });

    it('torta con mesa dulce: 7 días', () => {
      expect(
        motivoParaNoCancelar(
          senado(TipoPedido.TortaConMesaDulce, 6 * 24),
          ahora,
        ),
      ).toBeNull();
      expect(
        motivoParaNoCancelar(
          senado(TipoPedido.TortaConMesaDulce, 7 * 24),
          ahora,
        ),
      ).not.toBeNull();
    });

    it('en producción o después no se cancela', () => {
      expect(
        motivoParaNoCancelar(
          {
            estado: NombreEstadoPedido.EnProduccion,
            tipoPedido: TipoPedido.Torta,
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
