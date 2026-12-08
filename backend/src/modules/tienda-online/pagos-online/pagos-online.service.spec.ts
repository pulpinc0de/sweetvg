import type { ConfigService } from '@nestjs/config';
import type { DataSource, EntityManager } from 'typeorm';
import { ErrorDeNegocio } from '../../../common/errores/excepciones';
import type { Configuracion } from '../../../config/configuracion';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type {
  MercadoPagoService,
  OrdenExterna,
} from '../../../integraciones/mercadopago/mercadopago.service';
import type { ClientesService } from '../../clientes/clientes.service';
import type { StockVidrieraService } from '../../inventario-catalogo/stock-vidriera/stock-vidriera.service';
import {
  EstadoPago,
  type Pago,
} from '../../punto-venta/pagos/entities/pago.entity';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { Venta } from '../../punto-venta/ventas/entities/venta.entity';
import type { VentasService } from '../../punto-venta/ventas/ventas.service';
import type { CarritoService } from '../carrito/carrito.service';
import type { ConfirmacionDeSenaService } from './confirmacion-sena.service';
import type { ConfirmacionDeSaldoService } from './confirmacion-saldo.service';
import { PagosOnlineService } from './pagos-online.service';

const ID_PAGO = '0b6f3f0e-8a53-4d49-9a43-0f0d7e6f5a11';
const ID_VENTA = '7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const ID_PEDIDO = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';
const ID_ORDEN = 'ord-vigente';

function pago(datos: Partial<Pago> = {}): Pago {
  return {
    id: ID_PAGO,
    monto: 15000,
    estado: EstadoPago.PendienteConfirmacion,
    idOperacionExterno: ID_ORDEN,
    venta: { id: ID_VENTA },
    ...datos,
  } as Pago;
}

function orden(datos: Partial<OrdenExterna> = {}): OrdenExterna {
  return {
    id: ID_ORDEN,
    estado: 'aprobado',
    montoPagado: 15000,
    referenciaExterna: ID_PAGO,
    ...datos,
  };
}

const venta = {
  id: ID_VENTA,
  numeroVenta: 41,
  montoTotal: 15000,
  fechaHoraRetiro: new Date('2026-11-20T15:00:00Z'),
  carrito: { id: 'carrito-1' },
  cliente: {
    id: 'cliente-1',
    persona: { nombre: 'Ana', email: 'ana@correo.com' },
  },
  detalles: [
    {
      cantidad: 2,
      precioUnitario: 7500,
      producto: { nombre: 'Torta de chocolate' },
      modalidad: { nombre: 'Entera', unidadesBase: 8 },
    },
  ],
} as unknown as Venta;

describe('PagosOnlineService', () => {
  let mercadoPago: jest.Mocked<
    Pick<
      MercadoPagoService,
      'crearCobro' | 'obtenerOrden' | 'cancelarOrden' | 'verificarFirma'
    >
  >;
  let pagos: jest.Mocked<
    Pick<
      PagosService,
      | 'buscarBloqueado'
      | 'buscarPorId'
      | 'completar'
      | 'rechazar'
      | 'registrarOrdenExterna'
    >
  >;
  let ventas: jest.Mocked<
    Pick<VentasService, 'cargarParaConfirmar' | 'marcarPagada'>
  >;
  let stock: jest.Mocked<Pick<StockVidrieraService, 'descontar'>>;
  let carrito: jest.Mocked<Pick<CarritoService, 'marcarConvertido'>>;
  let clientes: jest.Mocked<Pick<ClientesService, 'registrarUltimaCompra'>>;
  let correo: jest.Mocked<Pick<CorreoService, 'enviar'>>;
  let sena: jest.Mocked<
    Pick<ConfirmacionDeSenaService, 'confirmar' | 'montoDistinto' | 'avisar'>
  >;
  let servicio: PagosOnlineService;

  beforeEach(() => {
    mercadoPago = {
      crearCobro: jest.fn(),
      obtenerOrden: jest.fn(),
      cancelarOrden: jest.fn(),
      verificarFirma: jest.fn().mockReturnValue(true),
    };
    pagos = {
      buscarBloqueado: jest.fn().mockResolvedValue(pago()),
      buscarPorId: jest.fn(),
      completar: jest.fn(),
      rechazar: jest.fn(),
      registrarOrdenExterna: jest.fn(),
    };
    ventas = {
      cargarParaConfirmar: jest.fn().mockResolvedValue(venta),
      marcarPagada: jest.fn(),
    };
    stock = { descontar: jest.fn().mockResolvedValue([]) };
    carrito = { marcarConvertido: jest.fn() };
    clientes = { registrarUltimaCompra: jest.fn() };
    correo = { enviar: jest.fn().mockResolvedValue(undefined) };
    sena = {
      confirmar: jest.fn().mockResolvedValue({
        alCliente: null,
        alAdministrador: null,
      }),
      montoDistinto: jest.fn().mockResolvedValue({
        alCliente: null,
        alAdministrador: null,
      }),
      avisar: jest.fn().mockResolvedValue(undefined),
    };

    const manager = {} as EntityManager;
    const dataSource = {
      transaction: jest.fn((accion: (m: EntityManager) => unknown) =>
        accion(manager),
      ),
    } as unknown as DataSource;
    const config = {
      get: () => ({ urlFrontend: 'https://sweetvg.test' }),
    } as unknown as ConfigService<{ app: Configuracion }, true>;

    servicio = new PagosOnlineService(
      config,
      dataSource,
      mercadoPago as unknown as MercadoPagoService,
      pagos as unknown as PagosService,
      ventas as unknown as VentasService,
      stock as unknown as StockVidrieraService,
      carrito as unknown as CarritoService,
      clientes as unknown as ClientesService,
      correo as unknown as CorreoService,
      sena as unknown as ConfirmacionDeSenaService,
      {} as ConfirmacionDeSaldoService,
    );
  });

  describe('iniciarCobro', () => {
    const lineas = [{ titulo: 'Torta', cantidad: 2, precioUnitario: 7500 }];

    beforeEach(() => {
      mercadoPago.crearCobro.mockResolvedValue({
        idOrden: 'ord-nueva',
        urlPago: 'https://mp.test/checkout',
      });
    });

    it('crea la orden, la anota en el pago y devuelve la dirección del checkout', async () => {
      const url = await servicio.iniciarCobro(
        venta,
        pago({ idOperacionExterno: null }),
        lineas,
        'ana@correo.com',
      );

      expect(url).toBe('https://mp.test/checkout');
      expect(mercadoPago.cancelarOrden).not.toHaveBeenCalled();
      expect(mercadoPago.crearCobro).toHaveBeenCalledWith(
        expect.objectContaining({
          referenciaExterna: ID_PAGO,
          urlRetorno: `https://sweetvg.test/compra/${ID_VENTA}`,
          // Si vuelve sin pagar, el cliente cae en el carrito.
          urlSinPago: 'https://sweetvg.test/carrito',
        }),
      );
      expect(pagos.registrarOrdenExterna).toHaveBeenCalledWith(
        ID_PAGO,
        'ord-nueva',
      );
    });

    it('si el cliente reintenta, cancela la orden anterior para que no se pague dos veces', async () => {
      await servicio.iniciarCobro(venta, pago(), lineas, null);

      expect(mercadoPago.cancelarOrden).toHaveBeenCalledWith(ID_ORDEN);
    });
  });

  describe('recibirNotificacion', () => {
    const notificacion = { tipo: 'order', idDato: ID_ORDEN };

    it('rechaza una notificación con firma inválida y no consulta nada', async () => {
      mercadoPago.verificarFirma.mockReturnValue(false);

      await expect(
        servicio.recibirNotificacion(notificacion),
      ).rejects.toBeInstanceOf(ErrorDeNegocio);
      expect(mercadoPago.obtenerOrden).not.toHaveBeenCalled();
    });

    it('ignora los eventos que no son de órdenes', async () => {
      await servicio.recibirNotificacion({ tipo: 'payment', idDato: '1' });

      expect(mercadoPago.obtenerOrden).not.toHaveBeenCalled();
    });

    it('confirma la compra cuando la orden está aprobada', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(orden());

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.completar).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ id: ID_PAGO }),
        ID_ORDEN,
      );
      expect(ventas.marcarPagada).toHaveBeenCalledWith(
        expect.anything(),
        venta,
      );
      expect(stock.descontar).toHaveBeenCalledWith(expect.anything(), [
        expect.objectContaining({ unidades: 16 }),
      ]);
      expect(carrito.marcarConvertido).toHaveBeenCalledWith(
        expect.anything(),
        'carrito-1',
      );
      expect(clientes.registrarUltimaCompra).toHaveBeenCalled();
      expect(correo.enviar).toHaveBeenCalledWith(
        expect.objectContaining({ para: 'ana@correo.com' }),
      );
    });

    it('una notificación repetida no vuelve a confirmar nada', async () => {
      pagos.buscarBloqueado.mockResolvedValue(
        pago({ estado: EstadoPago.Completado }),
      );
      mercadoPago.obtenerOrden.mockResolvedValue(orden());

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.completar).not.toHaveBeenCalled();
      expect(stock.descontar).not.toHaveBeenCalled();
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('ignora el aviso de una orden que no es la vigente del cobro', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ id: 'ord-de-un-intento-anterior' }),
      );

      await servicio.recibirNotificacion({
        tipo: 'order',
        idDato: 'ord-de-un-intento-anterior',
      });

      expect(pagos.completar).not.toHaveBeenCalled();
    });

    it('no confirma si MercadoPago acredita un monto distinto al esperado', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ montoPagado: 14999.99 }),
      );

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.completar).not.toHaveBeenCalled();
      expect(stock.descontar).not.toHaveBeenCalled();
    });

    it('si la orden fue rechazada, deja el pago como rechazado y no toca el stock', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ estado: 'rechazado', montoPagado: 0 }),
      );

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.rechazar).toHaveBeenCalled();
      expect(stock.descontar).not.toHaveBeenCalled();
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('si la orden sigue pendiente, no cambia nada', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ estado: 'pendiente', montoPagado: 0 }),
      );

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.completar).not.toHaveBeenCalled();
      expect(pagos.rechazar).not.toHaveBeenCalled();
    });

    it('ignora una orden cuya referencia no es de nuestro sistema', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ referenciaExterna: 'algo-que-no-es-un-uuid' }),
      );

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.buscarBloqueado).not.toHaveBeenCalled();
    });

    it('confirma el pago aunque la venta se haya pagado sin stock suficiente', async () => {
      stock.descontar.mockResolvedValue([
        { productoId: 'p1', necesarias: 16, disponibles: 3 },
      ]);
      mercadoPago.obtenerOrden.mockResolvedValue(orden());

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.completar).toHaveBeenCalled();
      expect(ventas.marcarPagada).toHaveBeenCalled();
    });

    it('si el correo falla, la compra queda confirmada igual', async () => {
      correo.enviar.mockRejectedValue(new Error('SendGrid caído'));
      mercadoPago.obtenerOrden.mockResolvedValue(orden());

      await expect(
        servicio.recibirNotificacion(notificacion),
      ).resolves.toBeUndefined();
      expect(pagos.completar).toHaveBeenCalled();
    });
  });

  describe('cerrarSiAbandonado', () => {
    it('si nunca se creó la orden, rechaza el pago sin cancelar nada', async () => {
      await servicio.cerrarSiAbandonado(pago({ idOperacionExterno: null }));

      expect(pagos.rechazar).toHaveBeenCalled();
      expect(mercadoPago.cancelarOrden).not.toHaveBeenCalled();
    });

    it('si en realidad se pagó, confirma la compra y no cancela la orden', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(orden());
      pagos.buscarPorId.mockResolvedValue(
        pago({ estado: EstadoPago.Completado }),
      );

      await servicio.cerrarSiAbandonado(pago());

      expect(pagos.completar).toHaveBeenCalled();
      expect(mercadoPago.cancelarOrden).not.toHaveBeenCalled();
    });

    it('si sigue abierta, cancela la orden y vuelve a consultar', async () => {
      mercadoPago.obtenerOrden
        .mockResolvedValueOnce(orden({ estado: 'pendiente', montoPagado: 0 }))
        .mockResolvedValueOnce(orden({ estado: 'rechazado', montoPagado: 0 }));
      pagos.buscarPorId.mockResolvedValue(pago());

      await servicio.cerrarSiAbandonado(pago());

      expect(mercadoPago.cancelarOrden).toHaveBeenCalledWith(ID_ORDEN);
      expect(mercadoPago.obtenerOrden).toHaveBeenCalledTimes(2);
      expect(pagos.rechazar).toHaveBeenCalled();
      expect(stock.descontar).not.toHaveBeenCalled();
    });

    it('si se pagó justo antes de cancelar, la segunda consulta confirma la compra', async () => {
      mercadoPago.obtenerOrden
        .mockResolvedValueOnce(orden({ estado: 'pendiente', montoPagado: 0 }))
        .mockResolvedValueOnce(orden());
      pagos.buscarPorId.mockResolvedValue(pago());

      await servicio.cerrarSiAbandonado(pago());

      expect(pagos.completar).toHaveBeenCalled();
      expect(pagos.rechazar).not.toHaveBeenCalled();
    });
  });
  describe('iniciarCobroDeSena', () => {
    it('cobra un solo ítem por el monto de la seña y vuelve al pedido', async () => {
      mercadoPago.crearCobro.mockResolvedValue({
        idOrden: 'ord-sena',
        urlPago: 'https://mp.test/checkout-sena',
      });

      const url = await servicio.iniciarCobroDeSena(
        { id: ID_PEDIDO, numeroPedido: 12 },
        pago({ idOperacionExterno: null, venta: null, monto: 25000 }),
        'ana@correo.com',
      );

      expect(url).toBe('https://mp.test/checkout-sena');
      expect(mercadoPago.crearCobro).toHaveBeenCalledWith(
        expect.objectContaining({
          referenciaExterna: ID_PAGO,
          items: [
            {
              titulo: 'Seña del pedido N° 12',
              cantidad: 1,
              precioUnitario: 25000,
            },
          ],
          urlRetorno: `https://sweetvg.test/pedido/${ID_PEDIDO}`,
        }),
      );
      expect(pagos.registrarOrdenExterna).toHaveBeenCalledWith(
        ID_PAGO,
        'ord-sena',
      );
    });
  });

  describe('recibirNotificacion de una seña', () => {
    const notificacion = { tipo: 'order', idDato: ID_ORDEN };
    const pagoDeSena = (datos: Partial<Pago> = {}) =>
      pago({ venta: null, pedido: { id: ID_PEDIDO } as never, ...datos });

    beforeEach(() => {
      pagos.buscarBloqueado.mockResolvedValue(pagoDeSena());
    });

    it('confirma la seña, no toca ventas ni stock y manda los avisos', async () => {
      const avisos = { alCliente: null, alAdministrador: null };
      sena.confirmar.mockResolvedValue(avisos);
      mercadoPago.obtenerOrden.mockResolvedValue(orden());

      await servicio.recibirNotificacion(notificacion);

      expect(sena.confirmar).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ id: ID_PAGO }),
        ID_PEDIDO,
        ID_ORDEN,
      );
      expect(sena.avisar).toHaveBeenCalledWith(avisos);
      expect(ventas.marcarPagada).not.toHaveBeenCalled();
      expect(stock.descontar).not.toHaveBeenCalled();
      expect(correo.enviar).not.toHaveBeenCalled();
    });

    it('con un monto distinto no confirma el pedido y alerta al Administrador', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ montoPagado: 14999.99 }),
      );

      await servicio.recibirNotificacion(notificacion);

      expect(sena.confirmar).not.toHaveBeenCalled();
      expect(sena.montoDistinto).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ id: ID_PAGO }),
        ID_PEDIDO,
        expect.objectContaining({ montoPagado: 14999.99 }),
      );
      expect(sena.avisar).toHaveBeenCalled();
    });

    it('una notificación repetida no vuelve a confirmar la seña', async () => {
      pagos.buscarBloqueado.mockResolvedValue(
        pagoDeSena({ estado: EstadoPago.Completado }),
      );
      mercadoPago.obtenerOrden.mockResolvedValue(orden());

      await servicio.recibirNotificacion(notificacion);

      expect(sena.confirmar).not.toHaveBeenCalled();
      expect(sena.avisar).not.toHaveBeenCalled();
    });

    it('si la orden fue rechazada, deja la seña como rechazada y el pedido sigue pendiente', async () => {
      mercadoPago.obtenerOrden.mockResolvedValue(
        orden({ estado: 'rechazado', montoPagado: 0 }),
      );

      await servicio.recibirNotificacion(notificacion);

      expect(pagos.rechazar).toHaveBeenCalled();
      expect(sena.confirmar).not.toHaveBeenCalled();
    });
  });
});
