import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type { CorreoService } from '../../../integraciones/correo/correo.service';
import type { PedidosService } from '../../pedidos-produccion/pedidos/pedidos.service';
import type { PagosService } from '../../punto-venta/pagos/pagos.service';
import type { UsuariosService } from '../../seguridad-acceso/empleados/usuarios.service';
import type { CarritoService } from '../carrito/carrito.service';
import { DesistirPedidoService } from './desistir-pedido.service';
import type { PagosOnlineService } from './pagos-online.service';
import { PedidosApartadosService } from './pedidos-apartados.service';
import { SenaImpagaService } from './sena-impaga.service';

const config = {
  get: () => ({ urlFrontend: 'https://tienda.test' }),
} as unknown as ConfigService<never, true>;
const transaccion = {
  manager: {},
  transaction: (trabajo: (m: unknown) => unknown) => trabajo({}),
} as unknown as DataSource;

const cancelado = (email: string | null = 'm@x.test') => ({
  id: 'pe1',
  numeroPedido: 12,
  tipoPedido: 'Torta',
  montoSena: 500,
  fechaEntregaComprometida: new Date('2026-12-01T09:00:00-03:00'),
  cliente: {
    persona: { nombre: 'María', apellido: 'Sosa', telefono: '3751', email },
  },
});

describe('PedidosApartadosService', () => {
  let pedidos: Record<string, jest.Mock>;
  let pagos: Record<string, jest.Mock>;
  let pagosOnline: { cerrarSiAbandonado: jest.Mock };
  let servicio: PedidosApartadosService;

  beforeEach(() => {
    pedidos = {
      tomarApartadoParaDescartar: jest.fn().mockResolvedValue(true),
      eliminarApartado: jest.fn(),
      apartadosDelCliente: jest.fn().mockResolvedValue(['a', 'b']),
    };
    pagos = {
      pendientesDelPedido: jest.fn().mockResolvedValue([{ id: 'pg1' }]),
      eliminarSinCompletarDelPedido: jest.fn().mockResolvedValue(true),
    };
    pagosOnline = { cerrarSiAbandonado: jest.fn() };
    servicio = new PedidosApartadosService(
      transaccion,
      pedidos as unknown as PedidosService,
      pagos as unknown as PagosService,
      pagosOnline as unknown as PagosOnlineService,
    );
  });

  it('cierra los cobros y borra el pedido', async () => {
    await expect(servicio.descartar('pe1', new Date())).resolves.toBe(true);

    expect(pagosOnline.cerrarSiAbandonado).toHaveBeenCalled();
    expect(pedidos.eliminarApartado).toHaveBeenCalled();
  });

  it.each(['tomarApartadoParaDescartar', 'eliminarSinCompletarDelPedido'])(
    'no lo borra si %s dice que no',
    async (metodo) => {
      (pedidos[metodo] ?? pagos[metodo]).mockResolvedValue(false);

      await expect(servicio.descartar('pe1', new Date())).resolves.toBe(false);
      expect(pedidos.eliminarApartado).not.toHaveBeenCalled();
    },
  );

  it('descarta todos los que dejó el cliente', async () => {
    await servicio.descartarLosDelCliente('c1', new Date());

    expect(pedidos.eliminarApartado).toHaveBeenCalledTimes(2);
  });
});

describe('SenaImpagaService', () => {
  let pedidos: Record<string, jest.Mock>;
  let correo: { enviar: jest.Mock };
  let apartados: { descartar: jest.Mock };
  let pagosOnline: { cerrarSiAbandonado: jest.Mock };
  let servicio: SenaImpagaService;

  beforeEach(() => {
    pedidos = {
      listarConSenaVencida: jest.fn().mockResolvedValue([{ id: 'pe1' }]),
      esApartado: jest.fn().mockResolvedValue(false),
      cancelarPorSenaImpaga: jest.fn().mockResolvedValue(cancelado()),
    };
    correo = { enviar: jest.fn() };
    apartados = { descartar: jest.fn() };
    pagosOnline = { cerrarSiAbandonado: jest.fn() };
    servicio = new SenaImpagaService(
      config,
      transaccion,
      pedidos as unknown as PedidosService,
      {
        pendientesDelPedido: jest.fn().mockResolvedValue([{ id: 'pg1' }]),
      } as unknown as PagosService,
      pagosOnline as unknown as PagosOnlineService,
      correo as unknown as CorreoService,
      apartados as unknown as PedidosApartadosService,
    );
  });

  it('cancela, avisa al cliente y cuenta', async () => {
    await expect(servicio.cancelarPedidosConSenaVencida()).resolves.toBe(1);

    expect(pagosOnline.cerrarSiAbandonado).toHaveBeenCalled();
    expect(correo.enviar).toHaveBeenCalledWith(
      expect.objectContaining({ para: 'm@x.test' }),
    );
  });

  it('el que compró en la tienda se descarta sin avisar', async () => {
    pedidos.esApartado.mockResolvedValue(true);

    await expect(servicio.cancelarPedidosConSenaVencida()).resolves.toBe(0);

    expect(apartados.descartar).toHaveBeenCalled();
    expect(correo.enviar).not.toHaveBeenCalled();
  });

  it('si ya no correspondía, no cuenta', async () => {
    pedidos.cancelarPorSenaImpaga.mockResolvedValue(null);

    await expect(servicio.cancelarPedidosConSenaVencida()).resolves.toBe(0);
  });

  it.each([new Error('falla'), 'sin detalle'])(
    'un pedido que falla (%s) no frena la corrida',
    async (falla) => {
      pedidos.esApartado.mockRejectedValue(falla);

      await expect(servicio.cancelarPedidosConSenaVencida()).resolves.toBe(0);
    },
  );

  it('sin correo no avisa, y si el envío falla igual queda cancelado', async () => {
    pedidos.cancelarPorSenaImpaga.mockResolvedValueOnce(cancelado(null));
    await expect(servicio.cancelarPedidosConSenaVencida()).resolves.toBe(1);
    expect(correo.enviar).not.toHaveBeenCalled();

    correo.enviar.mockRejectedValue(new Error('caído'));
    await expect(servicio.cancelarPedidosConSenaVencida()).resolves.toBe(1);
  });
});

describe('DesistirPedidoService', () => {
  let pedidos: Record<string, jest.Mock>;
  let pagosOnline: { cerrarSiAbandonado: jest.Mock };
  let usuarios: { listarAdministradoresActivos: jest.Mock };
  let correo: { enviar: jest.Mock };
  let servicio: DesistirPedidoService;

  const enEstado = (nombre: string, solicitud: object | null = null) => ({
    estado: { nombre },
    solicitud,
  });

  beforeEach(() => {
    pedidos = {
      buscarDelCliente: jest.fn().mockResolvedValue(enEstado('Senado')),
      cancelarPorElCliente: jest.fn().mockResolvedValue(cancelado()),
    };
    pagosOnline = { cerrarSiAbandonado: jest.fn() };
    usuarios = {
      listarAdministradoresActivos: jest
        .fn()
        .mockResolvedValue([{ nombre: 'Vanesa', email: 'v@x.test' }]),
    };
    correo = { enviar: jest.fn() };
    servicio = new DesistirPedidoService(
      config,
      transaccion,
      {
        clienteActivo: jest.fn().mockResolvedValue({ id: 'c1' }),
      } as unknown as CarritoService,
      pedidos as unknown as PedidosService,
      {
        pendientesDelPedido: jest.fn().mockResolvedValue([{ id: 'pg1' }]),
      } as unknown as PagosService,
      pagosOnline as unknown as PagosOnlineService,
      usuarios as unknown as UsuariosService,
      correo as unknown as CorreoService,
    );
  });

  it('cancela un señado y avisa al cliente y al negocio', async () => {
    await servicio.desistir('u1', 'pe1', 'Senado');

    expect(pagosOnline.cerrarSiAbandonado).not.toHaveBeenCalled();
    expect(correo.enviar.mock.calls.map(([m]) => m.para)).toEqual([
      'm@x.test',
      'v@x.test',
    ]);
  });

  it('si espera la seña, primero cierra los cobros abiertos', async () => {
    pedidos.buscarDelCliente.mockResolvedValue(enEstado('PendienteDeSena', {}));
    pedidos.cancelarPorElCliente.mockResolvedValue(cancelado(null));

    await servicio.desistir('u1', 'pe1', 'PendienteDeSena');

    expect(pagosOnline.cerrarSiAbandonado).toHaveBeenCalled();
    expect(correo.enviar).toHaveBeenCalledTimes(1);
  });

  it.each([
    [null, 'No encontramos ese pedido.'],
    [enEstado('PendienteDeSena'), 'se descarta solo'],
  ])('no cancela %j', async (pedido, mensaje) => {
    pedidos.buscarDelCliente.mockResolvedValue(pedido);

    await expect(
      servicio.desistir('u1', 'pe1', 'PendienteDeSena'),
    ).rejects.toMatchObject({ mensaje: expect.stringContaining(mensaje) });
    expect(pedidos.cancelarPorElCliente).not.toHaveBeenCalled();
  });

  it('sin Administradores solo avisa al cliente', async () => {
    usuarios.listarAdministradoresActivos.mockResolvedValue([]);

    await servicio.desistir('u1', 'pe1', 'Senado');

    expect(correo.enviar).toHaveBeenCalledTimes(1);
  });

  it('un correo que falla no deshace la cancelación', async () => {
    correo.enviar.mockRejectedValue(new Error('caído'));

    await expect(
      servicio.desistir('u1', 'pe1', 'Senado'),
    ).resolves.toBeUndefined();
  });
});
