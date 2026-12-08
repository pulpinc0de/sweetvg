import type { DataSource } from 'typeorm';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { Pago } from '../../punto-venta/pagos/entities/pago.entity';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { CuponesService } from '../../reportes-automatizaciones/automatizaciones/campana-reactivacion/cupones.service';
import type { ConfiguracionService } from '../../reportes-automatizaciones/configuracion/configuracion.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { PagosOnlineService } from '../pagos-online/pagos-online.service';
import { ComprasService } from './compras.service';

const AHORA = new Date('2026-11-10T15:00:00Z');

describe('ComprasService.cerrarComprasAbandonadas', () => {
  let pagos: jest.Mocked<Pick<PagosService, 'pendientesDeConfirmarAntesDe'>>;
  let pagosOnline: jest.Mocked<Pick<PagosOnlineService, 'cerrarSiAbandonado'>>;
  let configuracion: jest.Mocked<Pick<ConfiguracionService, 'obtener'>>;
  let servicio: ComprasService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(AHORA);
    pagos = { pendientesDeConfirmarAntesDe: jest.fn().mockResolvedValue([]) };
    pagosOnline = {
      cerrarSiAbandonado: jest.fn().mockResolvedValue(undefined),
    };
    configuracion = {
      obtener: jest.fn().mockResolvedValue({ minutosEsperaPago: 15 }),
    } as never;
    servicio = new ComprasService(
      {} as DataSource,
      {} as CarritoService,
      {} as VentasService,
      pagos as unknown as PagosService,
      pagosOnline as unknown as PagosOnlineService,
      configuracion as unknown as ConfiguracionService,
      {} as PedidosService,
      {} as CuponesService,
    );
  });

  afterEach(() => jest.useRealTimers());

  it('busca los cobros que esperan hace más que el plazo configurado', async () => {
    await servicio.cerrarComprasAbandonadas();

    const [limite] = pagos.pendientesDeConfirmarAntesDe.mock.calls[0];
    expect(limite).toEqual(new Date('2026-11-10T14:45:00Z'));
  });

  it('sin cobros abandonados, no hace nada', async () => {
    await expect(servicio.cerrarComprasAbandonadas()).resolves.toBe(0);
    expect(pagosOnline.cerrarSiAbandonado).not.toHaveBeenCalled();
  });

  it('cierra cada cobro abandonado y devuelve cuántos revisó', async () => {
    const abandonados = [{ id: 'p1' }, { id: 'p2' }] as Pago[];
    pagos.pendientesDeConfirmarAntesDe.mockResolvedValue(abandonados);

    await expect(servicio.cerrarComprasAbandonadas()).resolves.toBe(2);
    expect(pagosOnline.cerrarSiAbandonado).toHaveBeenCalledTimes(2);
  });

  it('si un cobro falla, sigue con los demás', async () => {
    pagos.pendientesDeConfirmarAntesDe.mockResolvedValue([
      { id: 'p1' },
      { id: 'p2' },
    ] as Pago[]);
    pagosOnline.cerrarSiAbandonado.mockRejectedValueOnce(
      new Error('MercadoPago no responde'),
    );

    await expect(servicio.cerrarComprasAbandonadas()).resolves.toBe(2);
    expect(pagosOnline.cerrarSiAbandonado).toHaveBeenCalledTimes(2);
  });
});
