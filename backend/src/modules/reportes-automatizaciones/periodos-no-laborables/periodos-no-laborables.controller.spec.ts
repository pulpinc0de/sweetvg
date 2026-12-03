import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { ConfiguracionService } from '../configuracion/configuracion.service';
import { PeriodosNoLaborablesController } from './periodos-no-laborables.controller';
import { PeriodosNoLaborablesService } from './periodos-no-laborables.service';

describe('Períodos no laborables: listado y rutas', () => {
  it('muestra cuáles terminaron y cuáles se pueden eliminar', async () => {
    const periodo = (id: string, fecha: string) => ({
      id,
      fechaDesde: fecha,
      fechaHasta: fecha,
      motivo: 'x',
    });
    const servicio = new PeriodosNoLaborablesService(
      {
        listarPeriodosNoLaborables: jest
          .fn()
          .mockResolvedValue([
            periodo('futuro', '2999-01-01'),
            periodo('pasado', '2000-01-01'),
          ]),
      } as unknown as ConfiguracionService,
      {} as PedidosService,
    );

    const lista = await servicio.listar();

    expect(lista.map((p) => [p.terminado, p.restriccionEliminar])).toEqual([
      [false, null],
      [true, expect.stringContaining('ya empezó')],
    ]);
  });

  it('avisa si el período a eliminar no existe', async () => {
    const servicio = new PeriodosNoLaborablesService(
      {
        buscarPeriodoNoLaborable: jest.fn().mockResolvedValue(null),
      } as unknown as ConfiguracionService,
      {} as PedidosService,
    );

    await expect(servicio.eliminar('x')).rejects.toMatchObject({
      mensaje: 'No encontramos el período no laborable.',
    });
  });

  it('el controlador delega', async () => {
    const dobles = {
      listar: jest.fn(),
      proximos: jest.fn(),
      registrar: jest.fn(),
      eliminar: jest.fn(),
    };
    const controlador = new PeriodosNoLaborablesController(
      dobles as unknown as PeriodosNoLaborablesService,
    );

    await controlador.listar();
    await controlador.proximos();
    await controlador.registrar({} as never);
    await controlador.eliminar('p');

    expect(dobles.eliminar).toHaveBeenCalledWith('p');
    expect(dobles.registrar).toHaveBeenCalledTimes(1);
  });
});
