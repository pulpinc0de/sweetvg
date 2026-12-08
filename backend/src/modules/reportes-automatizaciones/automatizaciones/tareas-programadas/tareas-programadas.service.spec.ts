import { Logger } from '@nestjs/common';
import type { VencimientosService } from '../../../inventario-catalogo/insumos/vencimientos.service';
import type { PedidosApartadosService } from '../../../tienda-online/pagos-online/pedidos-apartados.service';
import type { ComprasService } from '../../../tienda-online/compras/compras.service';
import type { CampanaReactivacionService } from '../campana-reactivacion/campana-reactivacion.service';
import type { RondasCotizacionService } from '../cotizaciones-automaticas/rondas-cotizacion.service';
import { TareasProgramadasService } from './tareas-programadas.service';

describe('TareasProgramadasService', () => {
  const trabajo = jest.fn();
  const dobles = {
    cerrarComprasAbandonadas: trabajo,
    descartarVencidos: trabajo,
    marcarLotesVencidos: trabajo,
    ejecutarSiCorresponde: trabajo,
    cerrarSeguimientosVencidos: trabajo,
    enviarRecordatorios: trabajo,
    cerrarVencidas: trabajo,
  };
  const servicio = new TareasProgramadasService(
    dobles as unknown as ComprasService,
    dobles as unknown as PedidosApartadosService,
    dobles as unknown as VencimientosService,
    dobles as unknown as CampanaReactivacionService,
    dobles as unknown as RondasCotizacionService,
  );
  let anotado: jest.SpyInstance;
  let errores: jest.SpyInstance;

  beforeEach(() => {
    trabajo.mockReset();
    anotado = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    errores = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  describe.each([
    ['cerrarCotizacionesVencidas', 2, 0],
    ['cerrarComprasAbandonadas', 2, 0],
    ['descartarPedidosSinPagar', 2, 0],
    ['marcarLotesVencidos', 2, 0],
    ['ejecutarCampanaDeReactivacion', { mensaje: 'hecho' }, null],
    ['cerrarSeguimientosDeCampana', 2, 0],
    ['recordarCuponesDeCampana', 2, 0],
  ] as const)('%s', (tarea, conTrabajo, sinTrabajo) => {
    it('anota solo cuando hizo algo', async () => {
      trabajo.mockResolvedValueOnce(sinTrabajo);
      await servicio[tarea]();
      expect(anotado).not.toHaveBeenCalled();

      trabajo.mockResolvedValueOnce(conTrabajo);
      await servicio[tarea]();
      expect(anotado).toHaveBeenCalledTimes(1);
    });

    it.each([new Error('caída'), 'texto'])(
      'anota la falla y puede volver a correr (%s)',
      async (falla) => {
        trabajo.mockRejectedValueOnce(falla).mockResolvedValue(sinTrabajo);

        await servicio[tarea]();
        await servicio[tarea]();

        expect(errores).toHaveBeenCalledTimes(1);
        expect(trabajo).toHaveBeenCalledTimes(2);
      },
    );

    it('no se pisa con la corrida anterior', async () => {
      let liberar: (valor: unknown) => void = () => undefined;
      trabajo.mockReturnValue(new Promise((resolver) => (liberar = resolver)));

      const primera = servicio[tarea]();
      await servicio[tarea]();
      liberar(sinTrabajo);
      await primera;

      expect(trabajo).toHaveBeenCalledTimes(1);
    });
  });
});
