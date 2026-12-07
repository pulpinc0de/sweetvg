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
  // Una respuesta nueva en cada llamada: su cuerpo solo se puede leer una vez.
  return jest.spyOn(global, 'fetch').mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(cuerpo), {
        status: estado,
        headers: { 'content-type': 'application/json' },
      }),
    ),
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

    it('el identificador de la orden se firma en minúsculas', () => {
      const ts = '1';
      const v1 = firmar(
        `id:ord01jq4s4ky8hwq6na5pxb65b3d3;request-id:r;ts:${ts};`,
      );

      expect(
        crearServicio().verificarFirma({
          firma: `ts=${ts},v1=${v1}`,
          idPedido: 'r',
          idDato: 'ORD01JQ4S4KY8HWQ6NA5PXB65B3D3',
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

    it('rechaza si cambió la orden informada (no se puede reusar la firma con otra)', () => {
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
        {
          titulo: 'Tarta de Limón (Entera)',
          cantidad: 1,
          precioUnitario: 15000.5,
        },
      ],
      urlRetorno: 'https://tienda.example.org/compra/1',
      emailComprador: 'ana@correo.com',
    };
    const respuestaOk = {
      id: 'ORD01ABC',
      checkout_url:
        'https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=ORD01ABC',
    };

    it('crea una orden online con los productos, el total exacto y la referencia, y devuelve su id y su dirección de pago', async () => {
      const llamada = simularRespuesta(201, respuestaOk);

      const cobro = await crearServicio().crearCobro(datos);

      expect(cobro).toEqual({
        idOrden: 'ORD01ABC',
        urlPago: respuestaOk.checkout_url,
      });
      const [url, opciones] = llamada.mock.calls[0];
      expect(url).toBe('https://api.mercadopago.com/v1/orders');
      expect((opciones as RequestInit).method).toBe('POST');
      expect((opciones as RequestInit).headers).toMatchObject({
        Authorization: 'Bearer APP_USR-token-de-prueba',
        'Content-Type': 'application/json',
      });
      const cuerpo = JSON.parse((opciones as RequestInit).body as string);
      expect(cuerpo).toMatchObject({
        type: 'online',
        processing_mode: 'manual',
        // 2 × 3200 + 1 × 15000,50: MercadoPago exige que coincida exactamente con la suma de los productos.
        total_amount: '21400.50',
        external_reference: 'pago-1',
        payer: { email: 'ana@correo.com' },
        items: [
          { title: 'Chocotorta (Porción)', quantity: 2, unit_price: '3200.00' },
          {
            title: 'Tarta de Limón (Entera)',
            quantity: 1,
            unit_price: '15000.50',
          },
        ],
        config: {
          online: {
            success_url: datos.urlRetorno,
            failure_url: datos.urlRetorno,
            pending_url: datos.urlRetorno,
            auto_return: 'approved',
          },
        },
      });
    });

    it('si se indica una dirección para el pago sin completar, es la de failure_url', async () => {
      const llamada = simularRespuesta(201, respuestaOk);
      const servicio = crearServicio();

      await servicio.crearCobro({
        ...datos,
        urlSinPago: 'https://tienda.example.org/carrito',
      });

      const [, opciones] = llamada.mock.calls[0];
      const { config } = JSON.parse((opciones as RequestInit).body as string);
      expect(config.online).toMatchObject({
        success_url: datos.urlRetorno,
        failure_url: 'https://tienda.example.org/carrito',
        pending_url: datos.urlRetorno,
      });
    });

    it('cada pedido lleva una clave de idempotencia distinta, para que un reintento no duplique la orden', async () => {
      const llamada = simularRespuesta(201, respuestaOk);
      const servicio = crearServicio();

      await servicio.crearCobro(datos);
      await servicio.crearCobro(datos);

      const clave = (n: number) =>
        (
          (llamada.mock.calls[n][1] as RequestInit).headers as Record<
            string,
            string
          >
        )['X-Idempotency-Key'];
      expect(clave(0)).toMatch(/^[0-9a-f-]{36}$/);
      expect(clave(1)).not.toBe(clave(0));
    });

    it('el total no arrastra errores de coma flotante', async () => {
      const llamada = simularRespuesta(201, respuestaOk);

      await crearServicio().crearCobro({
        ...datos,
        items: [{ titulo: 'Caramelo', cantidad: 3, precioUnitario: 0.1 }],
      });

      const cuerpo = JSON.parse(
        (llamada.mock.calls[0][1] as RequestInit).body as string,
      );
      expect(cuerpo.total_amount).toBe('0.30');
    });

    it('con una dirección de retorno que no es https no pide volver solo', async () => {
      const llamada = simularRespuesta(201, respuestaOk);

      await crearServicio().crearCobro({
        ...datos,
        urlRetorno: 'http://localhost:3001/compra/1',
      });

      const cuerpo = JSON.parse(
        (llamada.mock.calls[0][1] as RequestInit).body as string,
      );
      expect(cuerpo.config.online.auto_return).toBeUndefined();
      expect(cuerpo.config.online.success_url).toBe(
        'http://localhost:3001/compra/1',
      );
    });

    it('sin correo del cliente no manda comprador', async () => {
      const llamada = simularRespuesta(201, respuestaOk);

      await crearServicio().crearCobro({ ...datos, emailComprador: null });

      const cuerpo = JSON.parse(
        (llamada.mock.calls[0][1] as RequestInit).body as string,
      );
      expect(cuerpo.payer).toBeUndefined();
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
      simularRespuesta(400, { errors: [{ code: 'detalle técnico' }] });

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

    it.each([
      ['sin dirección de pago', { id: 'ORD01' }],
      ['sin identificador', { checkout_url: 'https://x.example' }],
      ['vacía', {}],
    ])('si MercadoPago responde %s, no deja seguir', async (_caso, cuerpo) => {
      simularRespuesta(201, cuerpo);

      await expect(crearServicio().crearCobro(datos)).rejects.toMatchObject({
        codigo: 'SERVICIO_NO_DISPONIBLE',
      });
    });
  });

  describe('obtenerOrden', () => {
    it.each([
      ['processed', 'aprobado'],
      ['failed', 'rechazado'],
      ['canceled', 'rechazado'],
      ['expired', 'rechazado'],
      ['created', 'pendiente'],
      ['processing', 'pendiente'],
      ['action_required', 'pendiente'],
      ['refunded', 'pendiente'],
    ])('traduce el estado %s a %s', async (estadoMp, esperado) => {
      simularRespuesta(200, {
        id: 'ORD01ABC',
        status: estadoMp,
        total_paid_amount: '6400.50',
        external_reference: 'pago-1',
      });

      expect(await crearServicio().obtenerOrden('ORD01ABC')).toEqual({
        id: 'ORD01ABC',
        estado: esperado,
        montoPagado: 6400.5,
        referenciaExterna: 'pago-1',
      });
    });

    it('consulta la orden pedida', async () => {
      const llamada = simularRespuesta(200, {
        id: 'ORD01ABC',
        status: 'created',
      });

      await crearServicio().obtenerOrden('ORD01ABC');

      expect(llamada.mock.calls[0][0]).toBe(
        'https://api.mercadopago.com/v1/orders/ORD01ABC',
      );
      expect((llamada.mock.calls[0][1] as RequestInit).method).toBe('GET');
      expect((llamada.mock.calls[0][1] as RequestInit).body).toBeUndefined();
    });

    it('una orden sin nada acreditado informa monto cero', async () => {
      simularRespuesta(200, { id: 'ORD01ABC', status: 'created' });

      expect((await crearServicio().obtenerOrden('ORD01ABC')).montoPagado).toBe(
        0,
      );
    });
  });

  describe('cancelarOrden', () => {
    it('pide cancelar la orden', async () => {
      const llamada = simularRespuesta(200, {
        id: 'ORD01ABC',
        status: 'canceled',
      });

      await crearServicio().cancelarOrden('ORD01ABC');

      expect(llamada.mock.calls[0][0]).toBe(
        'https://api.mercadopago.com/v1/orders/ORD01ABC/cancel',
      );
      expect((llamada.mock.calls[0][1] as RequestInit).method).toBe('POST');
    });

    it('si no se puede cancelar (ya no estaba abierta), no falla', async () => {
      simularRespuesta(409, { errors: [] });

      await expect(
        crearServicio().cancelarOrden('ORD01ABC'),
      ).resolves.toBeUndefined();
    });
  });
});
