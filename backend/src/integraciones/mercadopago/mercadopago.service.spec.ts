import { createHmac } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import type { Configuracion } from '../../config/configuracion';
import { MercadoPagoService } from './mercadopago.service';

const SECRETO = 'secreto-de-prueba';

function crearServicio(
  mercadoPago: Partial<Configuracion['mercadoPago']> = {},
) {
  const config = {
    get: () => ({
      mercadoPago: {
        accessToken: 'APP_USR-token-de-prueba',
        webhookSecret: SECRETO,
        urlPublicaApi: 'https://abc.example.org',
        ...mercadoPago,
      },
    }),
  } as unknown as ConfigService<{ app: Configuracion }, true>;
  return new MercadoPagoService(config);
}

/** La firma que MercadoPago calcularía para una notificación. */
function firmar(texto: string, secreto = SECRETO) {
  return createHmac('sha256', secreto).update(texto).digest('hex');
}

function simularRespuesta(estado: number, cuerpo: unknown) {
  return jest.spyOn(global, 'fetch').mockResolvedValue(
    new Response(JSON.stringify(cuerpo), {
      status: estado,
      headers: { 'content-type': 'application/json' },
    }),
  );
}

afterEach(() => jest.restoreAllMocks());

describe('MercadoPagoService', () => {
  describe('verificarFirma', () => {
    it('acepta una notificación bien firmada', () => {
      const ts = '1700000000000';
      const v1 = firmar(`id:123456;request-id:req-1;ts:${ts};`);

      expect(
        crearServicio().verificarFirma({
          firma: `ts=${ts},v1=${v1}`,
          idPedido: 'req-1',
          idDato: '123456',
        }),
      ).toBe(true);
    });

    it('el identificador alfanumérico se firma en minúsculas', () => {
      const ts = '1';
      const v1 = firmar(`id:abc123;request-id:r;ts:${ts};`);

      expect(
        crearServicio().verificarFirma({
          firma: `ts=${ts},v1=${v1}`,
          idPedido: 'r',
          idDato: 'ABC123',
        }),
      ).toBe(true);
    });

    it('omite del texto firmado lo que no viene en la notificación', () => {
      const ts = '5';
      const v1 = firmar(`ts:${ts};`);

      expect(
        crearServicio().verificarFirma({ firma: `ts=${ts},v1=${v1}` }),
      ).toBe(true);
    });

    it('rechaza una firma hecha con otra clave', () => {
      const ts = '1700000000000';
      const v1 = firmar(`id:123;request-id:r;ts:${ts};`, 'otra-clave');

      expect(
        crearServicio().verificarFirma({
          firma: `ts=${ts},v1=${v1}`,
          idPedido: 'r',
          idDato: '123',
        }),
      ).toBe(false);
    });

    it('rechaza si cambió el recurso informado (no se puede reusar la firma con otro pago)', () => {
      const ts = '1';
      const v1 = firmar(`id:123;request-id:r;ts:${ts};`);

      expect(
        crearServicio().verificarFirma({
          firma: `ts=${ts},v1=${v1}`,
          idPedido: 'r',
          idDato: '999',
        }),
      ).toBe(false);
    });

    it.each([
      ['sin cabecera de firma', undefined],
      ['vacía', ''],
      ['sin v1', 'ts=1'],
      ['sin ts', 'v1=abc'],
      ['con basura', 'cualquier cosa'],
      ['con v1 de otro largo', 'ts=1,v1=abc'],
    ])('rechaza una firma %s', (_caso, firma) => {
      expect(
        crearServicio().verificarFirma({ firma, idPedido: 'r', idDato: '1' }),
      ).toBe(false);
    });

    it('sin clave secreta configurada rechaza todo', () => {
      const ts = '1';
      const v1 = firmar(`id:1;request-id:r;ts:${ts};`);

      expect(
        crearServicio({ webhookSecret: undefined }).verificarFirma({
          firma: `ts=${ts},v1=${v1}`,
          idPedido: 'r',
          idDato: '1',
        }),
      ).toBe(false);
    });
  });

  describe('crearCobro', () => {
    const datos = {
      referenciaExterna: 'pago-1',
      items: [
        { titulo: 'Chocotorta (Porción)', cantidad: 2, precioUnitario: 3200 },
      ],
      urlRetorno: 'https://tienda.example.org/compra/1',
    };

    it('manda los productos, la referencia y las direcciones, y devuelve la dirección de pago', async () => {
      const llamada = simularRespuesta(201, {
        init_point: 'https://mp.example/checkout/123',
      });

      const { urlPago } = await crearServicio().crearCobro(datos);

      expect(urlPago).toBe('https://mp.example/checkout/123');
      const [url, opciones] = llamada.mock.calls[0];
      expect(url).toBe('https://api.mercadopago.com/checkout/preferences');
      expect((opciones as RequestInit).headers).toMatchObject({
        Authorization: 'Bearer APP_USR-token-de-prueba',
      });
      const cuerpo = JSON.parse((opciones as RequestInit).body as string);
      expect(cuerpo).toMatchObject({
        external_reference: 'pago-1',
        items: [
          {
            title: 'Chocotorta (Porción)',
            quantity: 2,
            unit_price: 3200,
            currency_id: 'ARS',
          },
        ],
        back_urls: { success: datos.urlRetorno },
        auto_return: 'approved',
        notification_url: 'https://abc.example.org/api/pagos-online/webhook',
      });
    });

    it('con una dirección de retorno que no es https no pide volver solo (MercadoPago no lo acepta)', async () => {
      const llamada = simularRespuesta(201, {
        init_point: 'https://mp.example/x',
      });

      await crearServicio().crearCobro({
        ...datos,
        urlRetorno: 'http://localhost:3001/compra/1',
      });

      const cuerpo = JSON.parse(
        (llamada.mock.calls[0][1] as RequestInit).body as string,
      );
      expect(cuerpo.auto_return).toBeUndefined();
    });

    it('sin dirección pública no manda la de notificaciones', async () => {
      const llamada = simularRespuesta(201, {
        init_point: 'https://mp.example/x',
      });

      await crearServicio({ urlPublicaApi: undefined }).crearCobro(datos);

      const cuerpo = JSON.parse(
        (llamada.mock.calls[0][1] as RequestInit).body as string,
      );
      expect(cuerpo.notification_url).toBeUndefined();
    });

    it('sin Access Token informa que el pago online no está disponible, sin llamar a MercadoPago', async () => {
      const llamada = jest.spyOn(global, 'fetch');

      await expect(
        crearServicio({ accessToken: undefined }).crearCobro(datos),
      ).rejects.toMatchObject({
        mensaje: 'El pago online no está disponible en este momento.',
        codigo: 'SERVICIO_NO_DISPONIBLE',
      });
      expect(llamada).not.toHaveBeenCalled();
    });

    it('si MercadoPago falla, el cliente recibe un mensaje sin tecnicismos', async () => {
      simularRespuesta(500, { message: 'internal', cause: 'detalle técnico' });

      const error = await crearServicio()
        .crearCobro(datos)
        .catch((e: unknown) => e);

      expect(error).toMatchObject({
        mensaje:
          'No pudimos procesar el pago en este momento. Intentá de nuevo en unos minutos.',
        codigo: 'SERVICIO_NO_DISPONIBLE',
      });
      expect(JSON.stringify(error)).not.toContain('detalle técnico');
    });

    it('si no hay conexión, informa que no pudo comunicarse', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new Error('ECONNRESET'));

      await expect(crearServicio().crearCobro(datos)).rejects.toMatchObject({
        mensaje:
          'No pudimos comunicarnos con MercadoPago. Intentá de nuevo en unos minutos.',
      });
    });

    it('si responde sin dirección de pago, no deja seguir', async () => {
      simularRespuesta(201, {});

      await expect(crearServicio().crearCobro(datos)).rejects.toMatchObject({
        codigo: 'SERVICIO_NO_DISPONIBLE',
      });
    });
  });

  describe('obtenerPago', () => {
    it.each([
      ['approved', 'aprobado'],
      ['rejected', 'rechazado'],
      ['cancelled', 'rechazado'],
      ['pending', 'pendiente'],
      ['in_process', 'pendiente'],
    ])('traduce el estado %s a %s', async (estadoMp, esperado) => {
      simularRespuesta(200, {
        id: 777,
        status: estadoMp,
        transaction_amount: 6400.5,
        external_reference: 'pago-1',
      });

      expect(await crearServicio().obtenerPago('777')).toEqual({
        id: '777',
        estado: esperado,
        monto: 6400.5,
        referenciaExterna: 'pago-1',
      });
    });
  });

  describe('buscarPagosPorReferencia', () => {
    it('devuelve los pagos hechos para ese cobro', async () => {
      const llamada = simularRespuesta(200, {
        results: [
          {
            id: 1,
            status: 'rejected',
            transaction_amount: 100,
            external_reference: 'p',
          },
          {
            id: 2,
            status: 'approved',
            transaction_amount: 100,
            external_reference: 'p',
          },
        ],
      });

      const pagos = await crearServicio().buscarPagosPorReferencia('p');

      expect(pagos.map((p) => p.estado)).toEqual(['rechazado', 'aprobado']);
      expect(llamada.mock.calls[0][0]).toBe(
        'https://api.mercadopago.com/v1/payments/search?external_reference=p',
      );
    });

    it('sin pagos devuelve una lista vacía', async () => {
      simularRespuesta(200, { results: [] });
      expect(await crearServicio().buscarPagosPorReferencia('p')).toEqual([]);
    });
  });
});
