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
      listarConSenaVencida: jest.fn().mockResolvedValue([{ id: 'pe1' }]),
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

  it('descarta los vencidos y los cuenta', async () => {
    await expect(servicio.descartarVencidos()).resolves.toBe(1);

    expect(pedidos.eliminarApartado).toHaveBeenCalled();
  });

  it('si ya no correspondía, no cuenta', async () => {
    pedidos.tomarApartadoParaDescartar.mockResolvedValue(false);

    await expect(servicio.descartarVencidos()).resolves.toBe(0);
  });

  it.each([new Error('falla'), 'sin detalle'])(
    'un pedido que falla (%s) no frena la corrida',
    async (falla) => {
      pedidos.listarConSenaVencida.mockResolvedValue([
        { id: 'pe1' },
        { id: 'pe2' },
      ]);
      pedidos.tomarApartadoParaDescartar.mockRejectedValueOnce(falla);

      await expect(servicio.descartarVencidos()).resolves.toBe(1);
    },
  );
});

describe('DesistirPedidoService', () => {
  let pedidos: Record<string, jest.Mock>;
  let usuarios: { listarAdministradoresActivos: jest.Mock };
  let correo: { enviar: jest.Mock };
  let servicio: DesistirPedidoService;

  const enEstado = (nombre: string) => ({ estado: { nombre } });

  beforeEach(() => {
    pedidos = {
      buscarDelCliente: jest.fn().mockResolvedValue(enEstado('Senado')),
      cancelarPorElCliente: jest.fn().mockResolvedValue(cancelado()),
    };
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
      usuarios as unknown as UsuariosService,
      correo as unknown as CorreoService,
    );
  });

  it('cancela un señado y avisa al cliente y al negocio', async () => {
    await servicio.desistir('u1', 'pe1', 'Senado');

    expect(correo.enviar.mock.calls.map(([m]) => m.para)).toEqual([
      'm@x.test',
      'v@x.test',
    ]);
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

  it('a un cliente sin correo no le escribe, pero avisa al negocio', async () => {
    pedidos.cancelarPorElCliente.mockResolvedValue(cancelado(null));

    await servicio.desistir('u1', 'pe1', 'Senado');

    expect(correo.enviar.mock.calls.map(([m]) => m.para)).toEqual([
      'v@x.test',
    ]);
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
