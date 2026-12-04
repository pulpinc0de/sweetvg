import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { MercadoPagoService } from './mercadopago.service';

describe('MercadoPagoService: fallas del servicio externo', () => {
  const servicio = new MercadoPagoService({
    get: () => ({ mercadoPago: { accessToken: 'APP_USR-prueba' } }),
  } as unknown as ConfigService<never, true>);
  let errores: jest.SpyInstance;

  beforeEach(() => {
    errores = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('anota una falla de red que no es un Error', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue('sin red');

    await expect(servicio.obtenerOrden('o1')).rejects.toBeDefined();
    expect(errores).toHaveBeenCalledWith(
      expect.stringContaining('error desconocido'),
    );
  });

  it('anota el código aunque no se pueda leer la respuesta', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 502,
      text: () => Promise.reject(new Error('cortada')),
    } as unknown as Response);

    await expect(servicio.obtenerOrden('o1')).rejects.toBeDefined();
    expect(errores).toHaveBeenCalledWith(expect.stringContaining('502'));
  });
});
