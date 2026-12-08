import {
  ErrorDeCampo,
  ErrorDeNegocio,
} from '../../../common/errores/excepciones';
import { fechaLocalISO, sumarDias } from '../../../common/utils/fechas';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { ConfiguracionService } from '../configuracion/configuracion.service';
import { PeriodosNoLaborablesService } from './periodos-no-laborables.service';

const hoy = fechaLocalISO();
const enDias = (dias: number) => sumarDias(hoy, dias);

describe('PeriodosNoLaborablesService', () => {
  let configuracion: {
    registrarPeriodoNoLaborable: jest.Mock;
    buscarPeriodoNoLaborable: jest.Mock;
    eliminarPeriodoNoLaborable: jest.Mock;
    periodosNoLaborablesDesde: jest.Mock;
  };
  let pedidos: { listarActivosConRetiroEntre: jest.Mock };
  let servicio: PeriodosNoLaborablesService;

  const datos = (desde: number, hasta: number) => ({
    fechaDesde: enDias(desde),
    fechaHasta: enDias(hasta),
    motivo: 'Vacaciones',
  });

  beforeEach(() => {
    configuracion = {
      registrarPeriodoNoLaborable: jest.fn(
        (d: { fechaDesde: string; fechaHasta: string; motivo: string }) =>
          Promise.resolve({ periodo: { id: 'p1', ...d } }),
      ),
      buscarPeriodoNoLaborable: jest.fn(),
      eliminarPeriodoNoLaborable: jest.fn().mockResolvedValue(undefined),
      periodosNoLaborablesDesde: jest.fn(),
    };
    pedidos = { listarActivosConRetiroEntre: jest.fn().mockResolvedValue([]) };
    servicio = new PeriodosNoLaborablesService(
      configuracion as unknown as ConfiguracionService,
      pedidos as unknown as PedidosService,
    );
  });

  it('la tienda avisa solo de los períodos que empiezan dentro de los próximos 15 días', async () => {
    configuracion.periodosNoLaborablesDesde.mockResolvedValue([
      { fechaDesde: enDias(-2), fechaHasta: enDias(1), motivo: 'En curso' },
      { fechaDesde: enDias(15), fechaHasta: enDias(16), motivo: 'Justo' },
      { fechaDesde: enDias(16), fechaHasta: enDias(20), motivo: 'Lejos' },
      { fechaDesde: enDias(30), fechaHasta: enDias(31), motivo: 'Un mes' },
    ]);

    expect(await servicio.proximos()).toEqual([
      { fechaDesde: enDias(-2), fechaHasta: enDias(1) },
      { fechaDesde: enDias(15), fechaHasta: enDias(16) },
    ]);
    expect(configuracion.periodosNoLaborablesDesde).toHaveBeenCalledWith(hoy);
  });

  it('registra el período y devuelve los pedidos activos que se retiran dentro de él', async () => {
    pedidos.listarActivosConRetiroEntre.mockResolvedValue([
      {
        id: 'x',
        numeroPedido: 15,
        fechaEntregaComprometida: new Date('2026-12-20T15:00:00Z'),
        estado: { nombre: 'Senado' },
        tipoPedido: 'Torta',
        cliente: {
          persona: {
            nombre: 'Ana',
            apellido: 'Pérez',
            telefono: '3751400000',
            email: null,
          },
        },
      },
    ]);

    const resultado = await servicio.registrar(datos(10, 20));

    expect(pedidos.listarActivosConRetiroEntre).toHaveBeenCalledWith(
      enDias(10),
      enDias(20),
    );
    expect(resultado.periodo).toMatchObject({
      motivo: 'Vacaciones',
      terminado: false,
      restriccionEliminar: null,
    });
    expect(resultado.pedidosAfectados).toEqual([
      {
        id: 'x',
        numeroPedido: 15,
        cliente: 'Ana Pérez',
        telefono: '3751400000',
        email: null,
        fechaEntregaComprometida: '2026-12-20T15:00:00.000Z',
        estado: 'Señado',
        tipoPedido: 'Torta personalizada',
      },
    ]);
  });

  it('rechaza un fin anterior al inicio y un inicio en el pasado', async () => {
    await expect(servicio.registrar(datos(5, 4))).rejects.toThrow(
      new ErrorDeCampo(
        'fechaHasta',
        'La fecha de fin debe ser posterior o igual a la fecha de inicio.',
      ),
    );
    await expect(servicio.registrar(datos(-1, 4))).rejects.toThrow(
      ErrorDeCampo,
    );
    expect(configuracion.registrarPeriodoNoLaborable).not.toHaveBeenCalled();
  });

  it('acepta un período de un solo día, que empieza hoy', async () => {
    await expect(servicio.registrar(datos(0, 0))).resolves.toBeDefined();
  });

  it('no deja guardar un período que se superpone con otro', async () => {
    configuracion.registrarPeriodoNoLaborable.mockResolvedValue({
      superpuesto: {
        fechaDesde: '2026-12-24',
        fechaHasta: '2026-12-26',
        motivo: 'Navidad',
      },
    });

    await expect(servicio.registrar(datos(10, 20))).rejects.toThrow(
      new ErrorDeNegocio(
        'Se superpone con el período del 24/12/2026 al 26/12/2026 (Navidad). ' +
          'Elegí otras fechas o eliminá ese período.',
      ),
    );
    expect(pedidos.listarActivosConRetiroEntre).not.toHaveBeenCalled();
  });

  it('elimina solo un período que todavía no empezó', async () => {
    configuracion.buscarPeriodoNoLaborable.mockResolvedValue({
      id: 'p1',
      fechaDesde: enDias(1),
      fechaHasta: enDias(3),
    });
    await servicio.eliminar('p1');
    expect(configuracion.eliminarPeriodoNoLaborable).toHaveBeenCalledWith('p1');

    configuracion.buscarPeriodoNoLaborable.mockResolvedValue({
      id: 'p2',
      fechaDesde: hoy,
      fechaHasta: enDias(3),
    });
    await expect(servicio.eliminar('p2')).rejects.toThrow(
      'El período ya empezó: no se puede eliminar.',
    );
  });
});
